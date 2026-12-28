# brainkey
동아리 활동 기록과 맞춤 추천 앱

- 맨 위 파일들: 설치형 앱 화면 (GitHub Pages가 그대로 보여 줌). 이름, 활동 내용, 비밀번호는 여기에 없고 동장의 구글 시트에만 저장됨
- `dev/google/`: 구글 시트의 Apps Script에 넣는 코드
- 화면 고치기: `dev/google/Index.html`을 고친 뒤 맨 위 폴더에서 `python3 dev/build.py` 실행. 설치와 오프라인 부분은 `bridge.js`, `sw.js`
- 테스트: `node dev/test.js`
