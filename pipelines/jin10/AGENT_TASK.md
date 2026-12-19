# Agent 每日任務：金十財經快訊 Top 20

> 這份是排程 agent 每天 08:10（台北時間）要執行的指令。方案 A（Claude Code 雲端排程）直接把本檔內容當作排程 prompt；搬到 GitHub 後由 `.github/workflows/daily-news.yml` 呼叫 agent 執行同一份。
>
> **狀態：⏸ 待接通**：(1) 金十 MCP Token（`JIN10_BEARER_TOKEN`）、(2) Notion 上層頁面與資料庫 ID（`NOTION_DATABASE_ID`）。接通前只能用 `--source fixture` 做演練。

## 步驟

1. **抓候選**
   ```bash
   # 在入口網站 repo 根目錄執行
   node pipelines/jin10/bin/daily.mjs candidates --source jin10-mcp --out pipelines/jin10/work/
   ```
   產出 `work/<今天>.candidates.json`：前一天 18:00 → 今天 08:00 的快訊，已去重，重要的排前面（最多 80 則）。
   - 輸出若出現「撞到翻頁上限」，在最後的回報中註明「資料可能不完整」。
   - 失敗（例如 Token 失效）→ 不要編造內容，回報錯誤後結束。

2. **挑 Top 20 並寫摘要**：讀 candidates，寫出 `work/<今天>.digest.json`（格式見 `fixtures/sample-digest.json`）。
   - **挑選標準**（依序）：對市場的影響程度 → 金十標記的重要性 → 時效。優先順序：各國央行與利率、總經數據（CPI、就業、GDP、PMI）、美股與台股、債券殖利率與匯率、原油與黃金、重大政策與地緣政治、加密貨幣。不要選盤中零碎報價、重複事件、純預告。
   - **同一事件合併成一則**，`sourceIds` 列出所有來源 id；`time` 用最早那則的時間。
   - **摘要**：每則 2–3 句，**一律用繁體中文（台灣用語）**，原文的簡體一律轉成繁體。第 1 句寫發生了什麼，第 2 句寫為什麼重要、影響哪些市場，第 3 句（可選）寫接下來要注意什麼。不要寫投資建議。
   - `title`：繁體中文，20 字以內；`category`：上面優先順序裡的類別名稱之一。
   - 候選不足 20 則時就照實際數量，不要硬湊。

3. **發佈**
   ```bash
   node pipelines/jin10/bin/daily.mjs publish --digest pipelines/jin10/work/<今天>.digest.json --out pipelines/jin10/out/ --site site
   ```
   驗證不通過（句數、簡體字、時間範圍、rank）時會列出錯誤，請修正 digest 後重跑，直到通過。
   產出 `out/<今天>.md`、`.json`、`.notion-payload.json`，並寫進網站：`site/data/news/<今天>.json`（唯一資料來源）、`site/content/archive/news/<今天>.md`。

4. **寫進 Notion**（⏸ 接通後才做）：依 `out/<今天>.notion-payload.json`，用 Notion 連接器在「每日財經快訊」資料庫建立一頁（欄位見 `notion/database-schema.json`）。接通前跳過這一步，只保留檔案。

5. **回報**：一句話說明完成幾則、範圍、有沒有異常，附上 md 檔路徑（Notion 接通後改附頁面連結）。
