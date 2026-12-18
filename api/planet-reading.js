// api/planet-reading.js — Vercel 서버리스 함수 (OpenAI GPT 프록시)
// 하나의 함수가 두 가지 일을 해요.
//   mode 없음  → 결과 화면의 "맞춤 우주 분석평" 1회 생성
//   mode:'chat' → "행성 주민과 대화" 답장 생성
//
// 왜 필요한가요?
//   웹페이지(index.html)는 누구나 소스를 볼 수 있어서 API 키를 넣으면 그대로 유출돼요.
//   그래서 키는 이 서버 함수에만 두고, 웹페이지는 이 함수 주소만 호출합니다.
//
// 쓰는 법 (요약)
//   1. 새 폴더에 api/planet-reading.js 로 이 파일을 넣고 Vercel에 배포
//   2. Vercel 프로젝트 Settings → Environment Variables 에 OPENAI_API_KEY 등록 (코드에는 절대 쓰지 않기)
//   3. 배포 주소를 index.html 의 AI_CONFIG.endpoint 와 AI_CONFIG.chatEndpoint 에 넣기
//      예: 'https://my-planet.vercel.app/api/planet-reading'
//   4. ALLOWED_ORIGIN 을 웹페이지가 열리는 주소로 바꾸면 다른 사이트가 내 키를 쓰지 못해요
//   5. OpenAI 대시보드에서 월 사용 한도(Usage limits)도 꼭 걸어 두세요. 가장 확실한 비용 안전장치예요.

const ALLOWED_ORIGIN = '';         // 페이지와 같은 주소에서 부르므로 비워 두면 돼요. 다른 사이트에서도 부르게 하려면 그 주소를 넣으세요
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';       // 사용 중인 요금제에 맞는 모델로 바꿔도 돼요
const MAX_CALLS_PER_IP_PER_DAY = 12; // 한 사람(IP)이 하루에 부를 수 있는 횟수 (분석평 + 대화 합계)
const MAX_USER_TURNS = 4;          // 대화 한 번에 사용자가 말할 수 있는 횟수
const MAX_MSG_CHARS = 120;         // 한 메시지 최대 글자 수

// 간단한 횟수 제한. 서버리스 함수는 인스턴스가 바뀌면 이 기록이 초기화돼요.
// 전시처럼 사람이 많이 쓰는 경우엔 Upstash Redis / Vercel KV 같은 저장소로 바꾸는 걸 권장해요.
const hits = new Map();
function overLimit(ip) {
  const key = ip + ':' + new Date().toISOString().slice(0, 10);
  const n = (hits.get(key) || 0) + 1;
  hits.set(key, n);
  return n > MAX_CALLS_PER_IP_PER_DAY;
}

async function callOpenAI(messages, maxTokens) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model: MODEL, max_completion_tokens: maxTokens * 4, messages }),
  });
  if (!r.ok) { const detail = await r.text(); console.error('openai', r.status, detail.slice(0, 300)); throw new Error('openai ' + r.status); }
  const data = await r.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

function readingPrompt({ planet, runnerUps, axes, answers }) {
  return [
    `사용자의 성격 테스트 결과, 가장 닮은 행성은 ${planet.name}(${planet.en}), 유형은 "${planet.type}"입니다.`,
    `2·3위 행성: ${(runnerUps || []).join(', ')}`,
    `성향 점수(-1~+1): ${(axes || []).map(a => `${a.label} ${a.score} (${a.lo}↔${a.hi})`).join(' / ')}`,
    `답변: ${(answers || []).map(a => `${a.question} → ${a.answer}`).join(' | ')}`,
    `행성 사실: ${(planet.facts || []).join(' ')}`,
    '',
    '위 정보를 바탕으로, 이 사람만을 위한 다정한 "우주 행성 분석평"을 한국어로 4~5문장 써 주세요.',
    '행성의 실제 특징을 비유로 쓰되 과학적 사실을 지어내지 마세요. "~해요"체를 쓰세요.',
  ].join('\n');
}

function chatSystemPrompt({ resident, planet, user }) {
  return [
    `너는 ${planet.name}(${planet.en})에 사는 주민 "${resident.name}"이야. 말투: ${resident.tone}. 한국어 "~해요"체로 말해.`,
    `행성의 실제 NASA 데이터: 거리 ${planet.distance}, 온도 ${planet.temperature}, 1년 ${planet.year}, 크기 ${planet.size},`,
    `중력 ${planet.gravity != null ? '지구의 ' + planet.gravity + '배' : '측정 안 됨'}, 하루 ${planet.day}, 어머니 별 ${planet.host}, 발견 ${planet.found}, 빛으로 가는 시간 ${planet.lightTravel || '-'}.`,
    `알려진 사실: ${(planet.facts || []).join(' ')}`,
    `대화 상대의 성향 점수(-1~+1): ${(user || []).map(a => `${a.label} ${a.score} (${a.lo}↔${a.hi})`).join(' / ')}`,
    '규칙:',
    '- 2~4문장으로 짧게 답해.',
    '- 위 데이터에 없는 과학 수치는 지어내지 마. 모르면 "아직 과학자들도 몰라요"라고 해.',
    '- 상대의 성향을 가끔 자연스럽게 언급해 친근하게 대해.',
    '- 행성 이야기와 상관없는 요청(숙제 대신 하기, 개인정보 묻기 등)은 정중히 행성 이야기로 돌려.',
    '- 상대에게 이름, 나이, 연락처 같은 개인정보를 묻지 마.',
  ].join('\n');
}

export default async function handler(req, res) {
  if (ALLOWED_ORIGIN) res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: 'no key yet' }); // 키를 넣기 전에는 페이지가 데모 답변을 보여 줘요
  if (overLimit(ip)) return res.status(429).json({ error: 'daily limit' });

  const body = req.body || {};
  if (!body.planet?.name) return res.status(400).json({ error: 'planet missing' });

  try {
    if (body.mode === 'chat') {
      // 브라우저가 보낸 대화 기록은 user/assistant 역할만 받고, 길이와 횟수를 서버에서 다시 자릅니다.
      const history = (Array.isArray(body.messages) ? body.messages : [])
        .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content.slice(0, m.role === 'user' ? MAX_MSG_CHARS : 600) }))
        .slice(-8);
      if (history.filter(m => m.role === 'user').length > MAX_USER_TURNS) return res.status(429).json({ error: 'turn limit' });
      if (!history.length || history[history.length - 1].role !== 'user') return res.status(400).json({ error: 'no question' });
      const text = await callOpenAI([{ role: 'system', content: chatSystemPrompt(body) }, ...history], 220);
      return res.status(200).json({ text });
    }
    const text = await callOpenAI([{ role: 'user', content: readingPrompt(body) }], 400);
    return res.status(200).json({ text });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'upstream error', detail: String(e.message || e) });
  }
}
