# pipelines/jin10：每日金十財經快訊 Top 20

> 2026-12-12 起併入入口網站 repo（原 `~/Documents/github/jin10-daily-news`）。指令都在入口網站根目錄執行，例如 `node pipelines/jin10/bin/daily.mjs ...`；測試由根目錄 `npm test` 一起跑。

每天 08:10（台北時間）整理**前一天 18:00 → 當天 08:00** 的金十快訊，由 agent 挑出 Top 20、每則寫 2–3 句繁體中文重點，寫進 Notion。

## 目前狀態

| 環節 | 狀態 |
|---|---|
| 時間範圍、去重排序、翻頁邏輯 | ✅ 完成，有測試 |
| 摘要驗證（2–3 句、最多 20 則、禁止簡體字、時間範圍） | ✅ 完成，有測試 |
| 輸出 JSON / Markdown 檔（Notion 的預留位置） | ✅ 完成，有測試 |
| Notion payload（建立頁面的格式） | ✅ 會產生檔案，**尚未送出** |
| 金十官方 MCP 資料來源 | ⏸ **待接通**：需要 Token；程式已寫好，但還沒對真實伺服器驗證 |
| Notion 寫入 | ⏸ **待接通**：需要上層頁面＋資料庫 ID |
| 每日排程（方案 A 雲端排程 → 之後搬 GitHub） | ⏸ 兩項接通後才建 |

## 流程

```
金十 MCP ──candidates──▶ work/<date>.candidates.json ──agent 挑選＋摘要──▶ work/<date>.digest.json
                                                                              │
                                                       publish（驗證不過就擋下）│
                                                                              ▼
                                         out/<date>.md ・ out/<date>.json ・ out/<date>.notion-payload.json ──▶ Notion（待接通）
```

agent 每天要做的事寫在 [`AGENT_TASK.md`](AGENT_TASK.md)。

## 指令

```bash
npm test   # 在入口網站根目錄跑，含本管線測試
node bin/daily.mjs candidates --date 2026-12-12 --source fixture --out work/   # 用合成資料演練
node bin/daily.mjs publish --digest fixtures/sample-digest.json --out out/
node bin/daily.mjs probe                                   # 接通金十時：看 MCP 工具與回傳格式
```

## 接通金十（待辦）

1. 到 https://mcp.jin10.com/app 註冊並申請 Token（需要手機驗證）。
2. Token 存進鑰匙圈，不要貼在對話或寫進檔案：
   `security add-generic-password -a "$USER" -s jin10-mcp-token -w`
3. 執行時再帶入：`JIN10_BEARER_TOKEN="$(security find-generic-password -s jin10-mcp-token -w)" node bin/daily.mjs probe`
4. 依 probe 結果修正 `src/sources/jin10-mcp.mjs` 的 `pickPage()`，用真實回傳錄一份 fixture，補上測試。

## 接通 Notion（待辦）

1. Eason 指定上層頁面 → 依 `notion/database-schema.json` 建立「每日財經快訊」資料庫。
2. 把資料庫 ID 設成 `NOTION_DATABASE_ID`；方案 A 用 Notion 連接器寫入，GitHub 版用 Notion API（Token 放 Secrets）。

## GitHub：用排程 workflow，不用 issue 驅動

`.github/workflows/daily-news.yml`（入口網站 repo 根目錄）：接通前只有手動觸發，cron 先註解掉；issue 只在失敗時自動開。發佈時加 `--site .` 寫進網站。

## 資料來源調查（2026-12-11）

- **金十官方 MCP**（採用）：`https://mcp.jin10.com/mcp`，Bearer Token，`list_flash` 用游標分頁。參考 [rt-game-440/jin10-mcp-skill](https://github.com/rt-game-440/jin10-mcp-skill)。
- 非官方網頁介面 `flash-api.jin10.com/get_flash_list`（RSSHub 等在用）：不用帳號，但隨時可能失效，也是灰色地帶，當備案。
- 第三方 MCP（stock-data-mcp、what-happen-mcp、Apify）：只拿得到最新幾十則，無法指定時間範圍。
