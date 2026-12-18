# 나와 닮은 행성: 웹에 게시하는 방법

이 폴더를 그대로 올리면 됩니다. **API 키 없이 먼저 공개하고, 키는 나중에 넣어도 돼요.**
키가 없을 때는 분석평과 주민 대화가 데모 답변으로 나오고, 키를 넣으면 같은 주소에서 GPT로 바뀌어요.

```
deploy/
├── index.html              ← 웹페이지
├── package.json            ← 설정 (건드리지 않아도 돼요)
├── vercel.json             ← 서버 함수가 최대 30초까지 일할 수 있게 하는 설정 (NASA 검색 + AI)
└── api/
    └── planet-reading.js   ← GPT를 대신 불러 주는 서버 함수 (키는 여기 코드가 아니라 Vercel 설정에 넣어요)
```

---

## 1단계. GitHub에 파일 올리기 (5분)

1. https://github.com 에서 가입하고 로그인해요.
2. 오른쪽 위 **+ → New repository**를 눌러요.
   - Repository name: `planet-match`
   - Public이나 Private 아무거나 괜찮아요.
   - **Create repository**를 눌러요.
3. 다음 화면에서 **uploading an existing file** 링크를 눌러요.
4. `deploy` 폴더 **안에 있는 것들**(`index.html`, `package.json`, `api` 폴더)을 한꺼번에 끌어다 놓아요.
   - `api` 폴더는 폴더째 끌어야 해요. 업로드 목록에 `api/planet-reading.js`로 보이면 맞아요.
   - `README.md`는 같이 올려도 되고 빼도 돼요.
5. 아래 **Commit changes**를 눌러요.

## 2단계. Vercel로 공개하기 (키 없이, 5분)

1. https://vercel.com 에서 **Sign Up → Continue with GitHub**로 가입해요. 요금제는 무료(Hobby)를 고르면 돼요.
2. 대시보드에서 **Add New… → Project**를 눌러요.
3. 목록에서 `planet-match` 옆의 **Import**를 눌러요.
4. 설정은 그대로 두고(Framework Preset: Other) **Deploy**를 눌러요.
5. 1분쯤 지나면 `https://planet-match-○○○.vercel.app` 같은 주소가 생겨요. **이 주소가 공개 웹 주소예요.**

이 상태로 누구나 테스트를 할 수 있어요. 분석평 옆에는 "기본 분석평 · AI 연결 준비 중"이라고 나와요.

## 3단계. 나중에 GPT 키 넣기

**먼저 비용 안전장치부터 걸어요.**

1. https://platform.openai.com 에 로그인해요.
2. **Settings → Limits**(또는 Billing → Usage limits)에서 월 사용 한도를 정해요. 과제 전시라면 몇 달러 정도로 충분해요.

**그다음 키를 Vercel에 넣어요.**

3. Vercel의 `planet-match` 프로젝트에서 **Settings → Environment Variables**로 가요.
4. 아래처럼 입력하고 **Save**를 눌러요.
   - Key: `OPENAI_API_KEY`
   - Value: 내 OpenAI API 키 (`sk-`로 시작)
5. **Deployments** 탭에서 맨 위 배포의 **⋯ → Redeploy**를 눌러요. 환경변수는 다시 배포해야 적용돼요.
6. 페이지에서 테스트를 다시 해 보면 분석평 옆 문구가 "GPT가 쓴 분석평"으로 바뀌어요.

> ⚠ 키는 **Vercel 설정 화면에만** 넣어 주세요. GitHub 파일이나 index.html, 채팅창에는 절대 붙여 넣지 마세요.
> 실수로 노출됐다면 OpenAI 대시보드에서 그 키를 바로 삭제(Revoke)하고 새로 만들면 돼요.

## 수정하고 싶을 때

Vercel은 GitHub 저장소를 지켜보고 있다가, 파일이 바뀌면 알아서 다시 배포해요. 1~2분 뒤 같은 주소에 반영돼요.

- **추천: Claude에게 GitHub를 연결해 두기.** 프로젝트에서 GitHub를 연결하고 `planet-match` 저장소를 쓰도록 허락하면, 수정을 요청할 때마다 Claude가 저장소에 직접 반영해요. 직접 할 일은 없어요.
- **직접 하기:** Claude가 고친 `index.html`을 받아서 GitHub 저장소의 **Add file → Upload files**로 같은 이름으로 다시 올리고 Commit하면 돼요.

## 비용 제한은 어떻게 걸려 있나요?

- 화면: 주민과의 대화는 한 사람이 하루 4번까지예요.
- 서버(`api/planet-reading.js` 위쪽 숫자): IP당 하루 60번, 대화 한 번에 4턴, 메시지당 120자예요. 숫자를 바꾸면 조절돼요.
- 테스트 한 번에 AI를 3번 불러요(맞춤 질문, 성향 해석, 분석평). 24개 밖 행성 찾기·주민 대화·친구 궁합 해설은 쓸 때마다 1번씩 더해져요.
- 서버 쪽 제한은 간단한 방식이라 완벽하지 않아요. **가장 확실한 안전장치는 3단계의 OpenAI 월 한도**예요.
