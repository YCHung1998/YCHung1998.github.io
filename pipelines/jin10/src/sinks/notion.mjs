// Notion 輸出（預留）：把 digest 轉成 Notion API「建立頁面」的 payload。
// 目前只產生 payload 檔，不送出。接通時：
//   - 方案 A（雲端排程 agent）：agent 用 Notion 連接器，依 payload 內容建立頁面
//   - GitHub Actions：POST https://api.notion.com/v1/pages，Header 帶 NOTION_TOKEN（放 GitHub Secrets）
// 資料庫欄位定義見 notion/database-schema.json。

const text = (content) => [{ type: 'text', text: { content } }];

export function toNotionPage(d, { databaseId }) {
  const children = [];
  for (const it of d.items) {
    children.push({
      object: 'block', type: 'heading_3',
      heading_3: { rich_text: text(`${it.rank}. ${it.title}`) },
    });
    children.push({
      object: 'block', type: 'paragraph',
      paragraph: { rich_text: text(`${it.time.slice(11, 16)}｜${it.category}｜${it.summary}`) },
    });
  }
  return {
    parent: { database_id: databaseId },
    properties: {
      名稱: { title: text(`每日財經快訊 ${d.date}`) },
      日期: { date: { start: d.date } },
      則數: { number: d.items.length },
      範圍: { rich_text: text(d.window.label) },
      來源: { select: { name: d.source ?? 'jin10' } },
    },
    children,
  };
}
