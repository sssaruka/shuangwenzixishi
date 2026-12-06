// 知乎开放平台 API 封装（直答 + 热榜），Bearer 鉴权
// 文档: .claude/skills/zhihu/references/http-api.md
const BASE = 'https://developer.zhihu.com';

const SECRET = () => process.env.ZHIHU_ACCESS_SECRET;

// 热榜模块级缓存 1 小时（额度 100 次/天，策划案 §4.1）
let hotCache = { at: 0, items: [] };

// 统一鉴权头：Bearer + 秒级时间戳（http-api.md 鉴权章节）
function authHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${SECRET()}`,
    'X-Request-Timestamp': String(Math.floor(Date.now() / 1000)),
    ...extra,
  };
}

export async function getHotList() {
  if (Date.now() - hotCache.at < 3600_000 && hotCache.items.length) return hotCache;
  const r = await fetch(`${BASE}/api/v1/content/hot_list`, {
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(`hotlist HTTP ${r.status}`);
  const j = await r.json();
  const items = (j?.Data?.Items || j?.Items || []).map(i => ({
    title: i.Title,
    url: i.Url,
    summary: i.Summary || '',
  }));
  if (!items.length) return { at: 0, items }; // 空结果（鉴权失败等）不进缓存
  hotCache = { at: Date.now(), items };
  return hotCache;
}

// 直答（OpenAI 兼容 /v1/chat/completions，SSE 流式）
// model 档位：zhida-fast-1p5（快速）/ zhida-thinking-1p5（深度）/ zhida-agent（实测 schema 遵从最好）
export async function chatStream({ messages, model } = {}) {
  return fetch(`${BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      model: model || process.env.ZHIHU_MODEL || 'zhida-agent',
      messages,
      stream: true,
    }),
  });
}
