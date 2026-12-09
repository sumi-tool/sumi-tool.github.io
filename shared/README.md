# スミヌリとアセスメントプラスで共通に使う部品

- `fix-text.js` … 読み取りのよくあるまちがいを直す（`SumiFix.fixText(文字)`）。1文字を1文字に入れかえるだけなので、位置はずれない。
  介護の言葉の一覧（`SumiFix.WORDS`）と、まちがえやすい文字の組（`SumiFix.GROUPS`）も入っている。
  ブラウザでは `<script src="https://sumi-tool.github.io/shared/fix-text.js"></script>`、Node では `require('./fix-text.js')`。
