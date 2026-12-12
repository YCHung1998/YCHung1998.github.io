# portal：Eason 的單一入口網站

https://ychung1998.github.io/ ，repo `YCHung1998/YCHung1998.github.io`（公開）。所有對外的個人網站都在這個 repo，按資料夾分開管理。設計決定見 [`docs/DESIGN.md`](docs/DESIGN.md)。

## 資料夾

```
site/               入口網站（Zola 0.23 / Tera 2）→ /
  content/            每個 .md ＝導覽列一個分頁（extra.icon / extra.nav_weight 決定圖示和順序；extra.href 可直接連到別的資料夾）
  templates/  static/
  data/               projects.json、sources.json 手動維護；news/、repos.json、games.json、status.json 由腳本產生
portfolio/          完整介紹（原 profile 網站）→ /portfolio/
  src/index.src.html  唯一內容來源；<!--@public-->…<!--@end--> 只在公開版，<!--@private:N--> 是私人段落的位置
  assets/             樣式與互動
  encrypted/private.html  /portfolio/private/ 發佈的檔案（StatiCrypt 加密頁；目前是「尚未開放」頁）
  private/            私人段落原文 blocks.json（.gitignore 排除，只在本機）
archive/2024/       2024 舊網站（去除個資後原樣封存）→ /archive/2024/
pipelines/jin10/    每日金十財經管線 → 寫進 site/data/news/
scripts/            build.mjs（組出整個網站）、sync-projects.mjs、health.mjs
tests/              入口網站與整站建置測試；各子專案的測試在自己的 tests/
.github/workflows/  deploy（推 main 就部署）、health（每天 08:45）、daily-news（待接通）
```

## 常用指令

```bash
npm test                  # 全部測試（site、portfolio、jin10），含真的組出整個網站的煙霧測試（需要 zola）
npm run build             # 組出整個網站到 public/
npm run serve             # 只預覽入口網站 http://127.0.0.1:1111
npm run portfolio:preview # 本機預覽完整介紹的公開版與私人版明文（需要 portfolio/private/blocks.json）
npm run sync              # 同步 GitHub repo 與 game-portal 遊戲 → site/data/
npm run health            # 健康檢查 → site/data/status.json（有問題時結束碼 3）
```

## 新增分頁

網站左下角「＋ 新增分頁」會開 GitHub 編輯器並預填範本；或在 `site/content/` 新增：

```toml
+++
title = "閱讀清單"
[extra]
icon = "📚"
nav_weight = 25   # 0 關於我、5 完整介紹、10 每日財經、30 專案、40 系統狀態、90 舊版網站
+++
```

## 完整介紹的私人版

- 公開版和私人版共用 `portfolio/src/index.src.html`。私人段落原文不進這個公開 repo，放在本機 `portfolio/private/blocks.json`。
- 私人段落改完後重新加密，再提交 `portfolio/encrypted/private.html`（密碼只在自己的終端機輸入）：

  ```bash
  read -s PROFILE_PASSWORD && export PROFILE_PASSWORD && npm run portfolio:encrypt && unset PROFILE_PASSWORD
  ```

- 加密頁的強度取決於密碼長度，建議 16 字元以上的短句；任何人都能下載加密檔離線猜密碼。

## 個資防護

- 測試會掃描組出來的每一頁 HTML：手機格式、任何 Email、GPA、履歷檔名都不能出現。
- 不能寫進公開 repo 的特定字串（中文名、前公司與客戶名稱、私人版字詞）放在 `tests/private-strings.local.txt`（`.gitignore` 排除，`#` 開頭是註解），只在本機多檢查一次。
- 舊網站：原始 repo 改名為 `YCHung1998.github.io-2024`，維持私人並封存（履歷 PDF 有手機、Email、GPA）。公開的是去除個資的副本。

## 部署

推到 `main` 由 `.github/workflows/deploy.yml` 測試、`scripts/build.mjs` 組出 `public/` 並部署（Settings → Pages 的來源是 **GitHub Actions**）。測試用的假財經摘要放在 `tests/fixtures/news/`，只在測試時注入。
