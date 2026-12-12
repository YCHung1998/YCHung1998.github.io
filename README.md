# portal：Eason 的單一入口網站

Zola 靜態網站（GitHub Pages），左側導覽列切換：🙋 關於我、📰 每日財經、🧩 專案與作品、🕒 系統狀態。設計決定見 [`docs/DESIGN.md`](docs/DESIGN.md)。

## 狀態

| 項目 | 狀態 |
|---|---|
| 網站四個分頁、導覽列自動產生、手機版 | ✅ 本機建置與截圖驗證過 |
| 專案同步（45 個公開 repo 全部分類、12 款遊戲） | ✅ |
| 健康檢查、系統狀態頁 | ✅（每日財經顯示 ⏸ 待接通） |
| GitHub Actions：deploy／health／daily-news | 📝 寫好、actionlint 通過，**還沒推上 GitHub，沒跑過** |
| 部署位置（repo 名稱、網址） | ⏸ 待 Eason 決定 |
| 每日財經 | ⏸ 待金十 Token；目前頁面上是**測試資料**（標題有【測試】），上線前刪除 |

## 結構

```
content/            每個 .md（或子資料夾）＝導覽列一個分頁；front matter 的 extra.icon / extra.nav_weight 決定圖示和順序
  _index.md           關於我（首頁）
  news/               每日財經（每天一個 <date>.md，由管線產生）
  projects.md  status.md
templates/          Tera 2 模板（Zola 0.23）；components.html 放共用元件
static/             style.css（約 120 行）、app.js（相對時間、深淺色、類別篩選）
data/
  projects.json       ✍️ 手動維護：展示分組、elsewhere、hidden
  sources.json        ✍️ 資料來源設定（每日財經 enabled=false 直到接通）
  news/<date>.json    每日財經的唯一資料來源（管線產生）
  repos.json games.json status.json   腳本產生
scripts/            sync-projects.mjs（同步 repo 與遊戲）、health.mjs（健康檢查）
pipelines/jin10/    每日金十財經管線（見其 README 與 AGENT_TASK.md）
tests/              node --test
```

## 常用指令

```bash
npm test            # 44 個測試，含真的跑 zola build 的煙霧測試（需要 zola）
npm run sync        # 同步 GitHub repo 與 game-portal 遊戲 → data/
npm run health      # 健康檢查 → data/status.json（有問題時結束碼 3）
zola serve          # 本機預覽 http://127.0.0.1:1111
```

## 新增分頁

網站左下角「＋ 新增分頁」會開 GitHub 編輯器並預填範本；或在 `content/` 新增：

```toml
+++
title = "閱讀清單"
[extra]
icon = "📚"
nav_weight = 25   # 0 關於我、10 每日財經、30 專案、40 系統狀態、90 舊版網站
+++
```

## 部署

- 網址：https://ychung1998.github.io/（根網址），repo：`YCHung1998/YCHung1998.github.io`（公開）。
- 推到 `main` 就會由 `.github/workflows/deploy.yml` 測試、建置並部署（Settings → Pages 的來源是 **GitHub Actions**）。
- 測試用的假摘要放在 `tests/fixtures/news/`，只在測試時注入，不會上線。

## 舊版網站（封存）

- 2024 年的舊網站原始 repo 改名為 `YCHung1998.github.io-2024`，維持私人並封存（裡面的履歷 PDF 有手機、Email、GPA）。
- 公開的是去除個資的副本：`static/archive/2024/`（拿掉 `CV.pdf`、`CV_old.pdf`、中文名、學校信箱，加上「封存」橫幅），網址 `/archive/2024/`，導覽列「🗄️ 舊版網站」分頁連過去。
- 測試會掃描所有產出的 HTML，確認沒有個資字串，也確認履歷 PDF 沒被發佈。
