// 知乎开放平台 API 封装（直答 + 热榜），Bearer 鉴权
// 文档: .claude/skills/zhihu/references/http-api.md
const BASE = 'https://developer.zhihu.com';

const SECRET = () => process.env.ZHIHU_ACCESS_SECRET;

// 热榜模块级缓存 1 小时（额度 100 次/天，策划案 §4.1）
let hotCache = { at: 0, items: [] };

export async function getHotList() {
  if (Date.now() - hotCache.at < 3600_000 && hotCache.items.length) return hotCache;
  const r = await fetch(`${BASE}/api/v1/content/hot_list`, {
    headers: { Authorization: `Bearer ${SECRET()}` },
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
export async function chatStream({ messages, model } = {}) {
  return fetch(`${BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SECRET()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: model || process.env.ZHIHU_MODEL || '快速回答',
      messages,
      stream: true,
    }),
  });
}
