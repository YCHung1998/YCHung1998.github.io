# portal：Eason 的單一入口網站

https://ychung1998.github.io/ ，repo `YCHung1998/YCHung1998.github.io`（公開）。所有對外的個人網站都在這個 repo，按資料夾分開管理。設計決定見 [`docs/DESIGN.md`](docs/DESIGN.md)。

## 資料夾

```
site/               入口網站（Zola 0.23 / Tera 2）→ /
  content/            每個 .md ＝首頁導覽列一個分頁（extra.icon / extra.nav_weight 決定圖示和順序；extra.href 可直接連到別的資料夾）
    archive/          封存區 → /archive/：每日財經、專案與作品、系統狀態、舊版網站；有自己的導覽列，首頁不連過來
  templates/  static/
  data/               projects.json、sources.json 手動維護；news/、repos.json、games.json、status.json 由腳本產生
portfolio/          完整介紹（原 profile 網站）→ /portfolio/
  src/index.src.html  唯一內容來源；<!--@public-->…<!--@end--> 只在公開版，<!--@private:N--> 是私人段落的位置
  assets/             樣式與互動
  encrypted/private.html  /portfolio/private/ 的私人版（StatiCrypt 加密頁），也是私人段落原文唯一的備份
  private/            本機明文 blocks.json、暫存（整個資料夾被 .gitignore 排除；可隨時從加密頁還原）
archive/2024/       2024 舊網站（去除個資後原樣封存）→ /archive/2024/
pipelines/jin10/    每日金十財經管線 → 寫進 site/data/news/ 與 site/content/archive/news/
scripts/            build.mjs（組出整個網站）、sync-projects.mjs、health.mjs
tests/              入口網站與整站建置測試；各子專案的測試在自己的 tests/
.github/workflows/  deploy（推 main 就部署）、health（每天 08:45）、daily-news（待接通）
```

## 常用指令

```bash
npm test                  # 全部測試（site、portfolio、jin10），含真的組出整個網站的煙霧測試（需要 zola）
npm run build             # 組出整個網站到 public/
npm run serve             # 只預覽入口網站 http://127.0.0.1:1111
npm run portfolio:preview # 本機預覽完整介紹的公開版與私人版明文（需要先 portfolio:unlock）
npm run sync              # 同步 GitHub repo 與 game-portal 遊戲 → site/data/
npm run health            # 健康檢查 → site/data/status.json（有問題時結束碼 3）
```

## 新增分頁

網站左下角「＋ 新增分頁」會開 GitHub 編輯器並預填範本；或在 `site/content/` 新增（出現在首頁導覽列）。要放進封存區，就放在 `site/content/archive/`：

```toml
+++
title = "閱讀清單"
[extra]
icon = "📚"
nav_weight = 25   # 首頁：0 關於我、5 完整介紹、10 專案；封存區：0 封存、10 每日財經、30 專案、40 系統狀態、90 舊版網站
+++
```

## 完整介紹的私人版

私人段落只以一種形式放在 repo（也就是網路上）：`portfolio/encrypted/private.html`。它就是網站上的私人版頁面，也是原文唯一的備份，需要時可以從它還原出原文。

**為什麼繞不過去**：這是真正的加密（StatiCrypt：PBKDF2 共 60 萬次推導金鑰＋AES），不是用程式擋住畫面。沒有密碼的話，改網頁、關掉 JavaScript、看原始碼、翻 git 歷史，都只會拿到亂碼。唯一的攻擊方式是下載加密檔後離線一個一個猜密碼，所以防線就是密碼本身：

- 密碼至少 16 個字、至少 8 種不同字元、開頭和結尾不能是空白，而且要輸入兩次一致，否則不加密。建議用 4–5 個隨機的詞，不要用詩句、成語或其他地方用過的密碼。
- 不提供「記住我」，不會把密碼存在瀏覽器裡，別人用同一台電腦也打不開。
- 加密前，會先確認密碼和目前的加密頁相同（要換密碼加 `--new-password`）。也會確認本機明文是從目前這一版還原的，避免拿舊版蓋掉別台電腦的修改（確定要蓋加 `--force`）。
- 加密後會立刻解密回來，逐段和原文核對，一致才寫檔。
- CI（不需要密碼）會檢查：已提交的私人版一定是加密頁或「尚未開放」頁，而且 `portfolio/private/` 沒有任何檔案進 git。
- 本機測試會用私人段落的文字和連結當指紋，掃描整個 git 歷史（所有分支的檔案和 commit message）。
- StatiCrypt 的版本和所有子套件都由 `package-lock.json` 鎖定，執行時只拿得到 `PATH`、`HOME` 和密碼。
- 明文暫存只放在 `portfolio/private/tmp/`，用完就刪。

**這些情況擋不住**：
- 密碼外流，或用在別的地方。
- 看過的人自己把內容抄下來。
- 有人拿到帶有 `#staticrypt_pwd=…` 的網址，等同拿到密碼。這裡從不產生這種「分享連結」；萬一外流，換密碼重新加密即可。
- 加密過程中，同一個使用者的其他程式可以讀到程序的環境變數，例如 `ps eww`。所以不要在別人也能登入的電腦上加密。

### 指令

第一次先在 repo 根目錄跑一次 `npm install`，會安裝鎖定版本的 StatiCrypt。下面的指令都用小括號包成子 shell，密碼只存在那個子 shell 裡，按 Ctrl-C 中斷也不會留在你的終端機（zsh 寫法，macOS 預設）。

加密（私人段落有修改時；之後提交 `portfolio/encrypted/private.html`）：

```bash
( IFS= read -rs "PROFILE_PASSWORD?密碼：" && echo && IFS= read -rs "PROFILE_PASSWORD_CONFIRM?再輸入一次：" && echo \
  && export PROFILE_PASSWORD PROFILE_PASSWORD_CONFIRM && npm run portfolio:encrypt )
```

換電腦或要修改前，從加密頁還原明文到 `portfolio/private/blocks.json`（不會進 git）：

```bash
( IFS= read -rs "PROFILE_PASSWORD?密碼：" && echo && export PROFILE_PASSWORD && npm run portfolio:unlock )
```

`npm run portfolio:preview` 會把兩個版本的明文放在 `portfolio/private/tmp/preview/` 給你看，看完可以刪掉。

## 個資防護

- 測試會掃描組出來的每一頁 HTML：手機格式、任何 Email、GPA、履歷檔名都不能出現。
- 不能寫進公開 repo 的特定字串（中文名、前公司與客戶名稱、私人版字詞）放在 `tests/private-strings.local.txt`（`.gitignore` 排除，`#` 開頭是註解），只在本機多檢查一次。
- 舊網站：原始 repo 改名為 `YCHung1998.github.io-2024`，維持私人並封存（履歷 PDF 有手機、Email、GPA）。公開的是去除個資的副本。

## 部署

推到 `main` 由 `.github/workflows/deploy.yml` 測試、`scripts/build.mjs` 組出 `public/` 並部署（Settings → Pages 的來源是 **GitHub Actions**）。測試用的假財經摘要放在 `tests/fixtures/news/`，只在測試時注入。
