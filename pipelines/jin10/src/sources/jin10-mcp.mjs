// 金十官方 MCP 資料來源（⏸ 待接通：需要 JIN10_BEARER_TOKEN）
//
// 已知事實（來源：github.com/rt-game-440/jin10-mcp-skill 的 README / SKILL.md / EXAMPLES.md）：
//   - 服務位址 https://mcp.jin10.com/mcp，Bearer Token 在 https://mcp.jin10.com/app 申請
//   - 流程 initialize → notifications/initialized → tools/list → tools/call
//   - 快訊工具 list_flash，游標分頁：回傳 data.next_cursor / data.has_more；優先讀 result.structuredContent
//
// ⚠️ 下面的傳輸與欄位對應「未對真實伺服器驗證」。接通時要做：
//   1. 先跑 `node bin/daily.mjs probe` 看 tools/list 與 list_flash 的實際回傳
//   2. 依實際欄位修正 pickPage()，並補一支用真實回傳錄下來的 fixture 測試
//
// Token 只從環境變數讀，絕不寫進檔案或 log。

import { collectWindow } from './paginate.mjs';
import { normalizeFlash } from '../normalize.mjs';

const DEFAULT_URL = 'https://mcp.jin10.com/mcp';
const PROTOCOL = '2025-11-25';

function requireToken(env = process.env) {
  const token = env.JIN10_BEARER_TOKEN;
  if (!token) {
    throw new Error('尚未設定 JIN10_BEARER_TOKEN（金十 MCP Token）。請先到 https://mcp.jin10.com/app 申請，見 README「接通金十」。');
  }
  return token;
}

/** 解析 JSON 或 SSE（text/event-stream）回應，取出 JSON-RPC 訊息 */
async function readRpc(res) {
  const body = await res.text();
  if ((res.headers.get('content-type') ?? '').includes('text/event-stream')) {
    const datas = body.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim());
    return datas.length ? JSON.parse(datas[datas.length - 1]) : null;
  }
  return body ? JSON.parse(body) : null;
}

export function createClient({ token = requireToken(), url = process.env.JIN10_MCP_SERVER_URL || DEFAULT_URL } = {}) {
  let sessionId = null;
  let nextId = 1;
  async function rpc(method, params, { notify = false } = {}) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': PROTOCOL,
        ...(sessionId ? { 'mcp-session-id': sessionId } : {}),
      },
      body: JSON.stringify(notify ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: nextId++, method, params }),
    });
    sessionId = res.headers.get('mcp-session-id') ?? sessionId;
    if (!res.ok) throw new Error(`金十 MCP ${method} 失敗：HTTP ${res.status}`);
    if (notify) return null;
    const msg = await readRpc(res);
    if (msg?.error) throw new Error(`金十 MCP ${method} 錯誤：${msg.error.message}`);
    return msg?.result;
  }
  return {
    async init() {
      await rpc('initialize', { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'daily-news', version: '0.1.0' } });
      await rpc('notifications/initialized', {}, { notify: true });
    },
    listTools: () => rpc('tools/list', {}),
    async callTool(name, args) {
      const r = await rpc('tools/call', { name, arguments: args });
      if (r?.isError) throw new Error(`金十 MCP 工具 ${name} 回報錯誤`);
      return r?.structuredContent ?? r;
    },
  };
}

/** ⚠️ 欄位名稱為推測（未驗證）：接通後依 probe 結果修正 */
export function pickPage(result) {
  const data = result?.data ?? result;
  const list = data?.items ?? data?.list ?? data?.flashes ?? (Array.isArray(data) ? data : null);
  if (!Array.isArray(list)) throw new Error('看不懂 list_flash 的回傳格式，請先跑 probe 並修正 pickPage()');
  return { items: list, nextCursor: data?.next_cursor ?? null, hasMore: Boolean(data?.has_more) };
}

export async function fetchFlashes(window, { client = createClient(), maxPages } = {}) {
  await client.init();
  const res = await collectWindow(window, async (cursor) => {
    const page = pickPage(await client.callTool('list_flash', cursor ? { cursor } : {}));
    // 先轉成統一格式，collectWindow 才能比較時間
    return { ...page, items: page.items.map(normalizeFlash).filter(Boolean) };
  }, { maxPages });
  return res;
}
