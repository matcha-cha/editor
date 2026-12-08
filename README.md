# cha EXCERPT EDITOR — 글 발췌기

글 일부를 골라 책 한 쪽처럼 꾸민 이미지로 저장하는 웹 도구예요. 브라우저에서 바로 열어 쓰고, 로그인이나 서버가 필요 없어요.

## 지키는 원칙

- 원문과 사진은 외부 서버로 보내지 않아요. 작업, 보관함, 사진, 내 폰트는 모두 그 브라우저(localStorage·IndexedDB)에만 저장돼요.
- 미리보기와 저장한 이미지는 같은 배치 함수(`buildPage`)로 그려서 똑같이 나와요.
- 기존 사용자 데이터와 설정은 보존해요. 예전 형식은 불러올 때 새 형식으로 옮겨요.
- PC, iPhone(Safari), Android를 모두 고려해요.

## 파일 구조

| 파일 | 내용 |
| --- | --- |
| `index.html` | 화면 뼈대. `#paper-css`는 저장 이미지에도 그대로 들어가는 본문 CSS라 이 파일 안에 둬요 |
| `css/editor.css` | 편집기 화면 스타일 |
| `js/01-core.js` | 기본값, 상태 불러오기/저장, 되돌리기, 서식 계산, 글꼴·사진 저장소(IndexedDB) |
| `js/02-objects.js` | 사진·구분선·HTML 블록, 끌어서 옮기기 |
| `js/03-layout.js` | `buildPage`(미리보기·저장 공통 배치), 테마, 페이지 나누기, 세로쓰기, 삽화 |
| `js/04-panel.js` | 설정 칸 화면과 입력 처리 |
| `js/05-text.js` | 원문을 고쳐도 서식 유지, 맞춤법, 프리셋 |
| `js/06-export.js` | 이미지 저장(SVG foreignObject → canvas, 글꼴·사진 내장), 시작 처리 |
| `js/07-guide.js` | 설정 찾기, 탭 설명, 사용법, 빈 화면 안내 |
| `js/08-archive.js` | 발췌 보관함, 백업 파일 만들기·가져오기 |

스크립트는 빌드 없이 순서대로 불러오는 일반 스크립트예요. 앞 파일의 함수와 변수를 뒤 파일에서 그대로 써요.

## 테스트

Playwright(Python)로 실제 브라우저에서 확인해요. 미리보기와 저장 이미지 일치, 기능, 모바일 동작을 다뤄요.

```sh
cd tests
pip install -r requirements.txt
python -m playwright install chromium   # 크롬이 이미 있으면 CHROME_PATH=/경로/chrome 으로 대신
npm install                             # 네트워크 없이도 같은 결과가 나오도록 Pretendard 글꼴을 로컬에 둠
python run_all.py                       # 전체
python run_all.py test_archive          # 하나만
```

테스트는 저장소 루트를 `127.0.0.1:8765`에 띄워서 돌려요(`TEST_PORT`로 바꿀 수 있어요). 외부 글꼴 CDN 요청은 로컬 Pretendard로 대신하거나 막아요.
