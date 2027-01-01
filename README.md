# 뻔한 봉투

"네 AI한테 이대로 물어봐"라고 적힌 봉투를 친구에게 보내는 웹 서비스입니다. 친구가 자기 AI에게 물어본 뒤 화면 속 봉투를 손가락으로 뜯으면, AI가 맨 먼저 댈 것 같은 이름이 안에 미리 적혀 있습니다.

![뜯는 중인 봉투, 이름이 맞았을 때의 속지, 빗나갔을 때 나오는 커피 쿠폰](docs/screens.png)

왼쪽부터 봉투를 뜯는 중, 맞았을 때, 빗나갔을 때입니다. 빗나가면 봉투에서 쿠폰이 한 장 더 나오고, 윗부분을 뜯어 보낸 사람에게 돌려보냅니다.

- 주소: https://bjh8379-source.github.io/bongtu/ (`main`에 올리면 GitHub Actions가 이 주소로 배포합니다)
- 자료 출처: [GenRank.com](https://www.genrank.com/ko-kr)

## GenRank.com 자료를 어떻게 쓰나

GenRank.com은 매주 일요일에 AI 여섯 곳(OpenAI, 구글, Anthropic의 모델과 구글 AI 개요, 네이버 AI탭, 네이버 AI 브리핑)에 같은 질문을 던지고 답을 공개합니다. 그중에는 몇 주째 거의 모두가 같은 이름부터 대는 질문이 있습니다. 순위로는 볼 것이 없지만, 친구의 AI가 무엇부터 말할지 미리 적어 두고 내기를 걸 수 있습니다.

공개 API v2에서 두 경로만 부릅니다. 부르는 코드는 [`src/genrank.mjs`](src/genrank.mjs)에 모여 있습니다.

| 경로 | 무엇에 쓰나 |
|---|---|
| `GET /runs` | 측정이 끝난 주를 확인합니다. 끝나지 않은 주의 답으로는 봉투를 만들거나 뜯지 않습니다. |
| `GET /questions/results` | 질문 50개씩, 그 주의 답과 답에 나온 이름, 답이 나온 시각, 최근 4주 동안 이름마다 몇 번 어느 자리에 나왔는지를 받습니다. 봉투 고르기, 채점, 따온 문장, 이름 쪽이 모두 여기서 나옵니다. |

받은 답은 `.cache/`에 두고 같은 주에는 다시 부르지 않습니다. 브라우저는 API를 부르지 않으므로 키가 밖으로 나가지 않습니다. 답 원문은 저장소에도 사이트에도 싣지 않고, 이름이 나온 대목만 짧게 따와 원래 질문 페이지로 이어 둡니다.

## 봉투를 고르고, 봉하고, 뜯는 법

**고르기** ([`src/pick.mjs`](src/pick.mjs), [`src/select.mjs`](src/select.mjs)). 봉투가 될 만한 질문 121개를 미리 골라 [`data/questions.json`](data/questions.json)에 적어 두었습니다. 그 가운데 아래 네 가지에 모두 맞는 것만 그 주의 봉투가 됩니다. 2026년 12월 27일 답으로는 104개였습니다.

- 4주 동안 나온 답 24개 중 21개 이상에 그 이름이 나온다.
- 나올 때의 평균 자리가 1.3번째보다 뒤가 아니다.
- 마지막 주에 여섯 곳 중 다섯 곳 이상이 그 이름부터 댔다.
- 이름 하나에 봉투는 한 통만 만든다.

투자, 금융 상품, 종교, 건강을 묻는 질문은 처음부터 목록에 넣지 않았습니다. 살펴보다가 뺀 질문과 그 까닭은 같은 파일의 `skip`에 있습니다.

**봉하기** ([`src/seal.mjs`](src/seal.mjs)). 매주 토요일 저녁에 GitHub Actions가 다음 날 나올 이름을 적어 봉합니다. 봉투마다 질문, 이름, 맞은 것으로 볼 표기, 근거, 난수를 글로 적고 그 글의 SHA-256 지문만 `seals/<날짜>.json`으로 공개합니다. 글은 잠가서 `seals/<날짜>.sealed`에 둡니다.

**뜯기** ([`src/open.mjs`](src/open.mjs)). 측정이 끝나면 월요일 새벽에 잠근 글을 열어 지문을 다시 재고, 새 답과 맞춰 봅니다. 봉한 시각보다 먼저 나온 답이 섞여 있으면 멈춥니다. 맞은 것과 빗나간 것을 모두 `opened/<날짜>.json`과 사이트에 남깁니다.

맞았는지 빗나갔는지는 [`src/firstname.mjs`](src/firstname.mjs)의 규칙으로 가립니다. 답을 처음부터 읽어 봉투 속 이름이 다른 어떤 이름보다 먼저 나오면 맞은 것입니다. 애매하면 봉투에 불리하게 셉니다.

첫 봉투 104통은 2027년 1월 2일 0시 4분에 봉했고, 1월 3일에 나온 답으로 뜯습니다. 결과는 [뜯은 봉투](https://bjh8379-source.github.io/bongtu/opened/)에 있습니다.

## 지문을 손으로 확인하는 법

1. 봉할 때 공개한 지문을 봅니다. `seals/2027-01-03.json`의 `sha256`이고, 같은 파일이 [릴리스](https://github.com/bjh8379-source/bongtu/releases/tag/seal-2027-01-03)에도 있습니다. 릴리스와 커밋 시각은 GitHub 서버가 남긴 것입니다.
2. 봉투를 뜯은 뒤에는 속에 적었던 글이 사이트에 그대로 올라옵니다. 그 글의 지문을 직접 잽니다. 끝의 `1.txt`는 봉투 번호입니다.

   ```sh
   curl -s https://bjh8379-source.github.io/bongtu/opened/2027-01-03/1.txt | shasum -a 256
   ```

3. 두 값이 같으면 봉한 뒤로 글을 한 글자도 고치지 않은 것입니다.

채점 규칙을 나중에 바꾸지 않았는지도 볼 수 있습니다. `shasum -a 256 src/firstname.mjs`의 값이 봉인 파일의 `rule`에 적힌 값과 같아야 합니다.

## 돌려 보기

Node.js 22 이상이 필요합니다.

```sh
npm ci
npm test
echo 'GENRANK_API_KEY=받은 키' > .env.local   # https://www.genrank.com/api-key
npm run build                                  # dist/ 에 만듭니다
python3 -m http.server -d dist 8000            # http://localhost:8000
```

`BONGTU_WEEK=2026-12-27 npm run build`처럼 주를 적으면 `.cache/`에 받아 둔 그 주 답으로만 만들고 API를 부르지 않습니다. 봉하기(`npm run seal`)와 뜯기(`npm run open`)에는 봉투를 잠그는 열쇠 `SEAL_KEY`가 더 필요합니다.

| 폴더 | 내용 |
|---|---|
| `src/` | 자료 받기, 고르기, 봉하기, 뜯기, 사이트 만들기 |
| `src/page/` | 쪽마다의 HTML |
| `site/` | 브라우저에서 도는 코드와 모양, 글꼴. 봉투 뜯기는 `envelope*.js`에 있고 라이브러리 없이 WebGL2와 캔버스로 그립니다. |
| `test/`, `checks/` | 봉투 규칙 시험, 사이트 시험 |
| `.github/workflows/` | 토요일 봉인, 월요일 개봉과 배포 |

보낸 사람 이름과 내기로 건 것은 주소의 `#` 뒤에만 적힙니다. 브라우저는 그 부분을 서버로 보내지 않습니다.

## AI가 한 일

주제와 디자인을 고르는 일부터 코드, 그림, 화면 글까지 [Claude Code](https://claude.com/claude-code)(Claude Opus 5.6)가 했습니다. 출품자는 지킬 조건을 정하고, 시안을 써 보면서 고칠 점을 짚었습니다.

봉투 속 이름은 AI가 짐작해 쓴 것이 아닙니다. 위의 규칙으로 GenRank.com의 답에서 계산합니다.

## 출처와 라이선스

- 답, 이름, 순위 자료: [GenRank.com](https://www.genrank.com/ko-kr)
- 코드: [MIT](LICENSE)
- 글꼴: 나눔손글씨 펜과 프리텐다드, 둘 다 SIL Open Font License입니다. [`site/fonts/`](site/fonts/)에 라이선스 글과 함께 두었고, 사이트를 만들 때 쓰인 글자만 남깁니다.
