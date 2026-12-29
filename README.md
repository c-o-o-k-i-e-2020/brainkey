# brainkey
동아리 활동 기록과 맞춤 추천 앱

- 맨 위 파일들: 설치형 앱 화면 (GitHub Pages가 그대로 보여 줌). 이름, 활동 내용, 비밀번호는 여기에 없고 동장의 구글 시트에만 저장됨
- `dev/google/`: 구글 시트의 Apps Script에 넣는 코드
- 화면 고치기: `dev/google/Index.html`을 고친 뒤 맨 위 폴더에서 `python3 dev/build.py` 실행. 설치와 오프라인 부분은 `bridge.js`, `sw.js`
- 테스트: `node dev/test.js`, `node dev/test-evals.js 예전Code.gs`, `node dev/test-v3.js 예전Code.gs` (예전 파일은 `git show c1e861d:dev/google/Code.gs`와 `git show 9588808:dev/google/Code.gs`)
- 화면은 예전 `Code.gs`와도 돌아가야 함. 서버가 주는 `v` 숫자로 새 기능을 켬
