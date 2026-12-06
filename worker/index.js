// Cloudflare Worker 入口：静态资源（Assets）+ /api/story(SSE) + /api/hotlist
// 剧情生成走 DeepSeek（Secret：wrangler secret put DEEPSEEK_API_KEY）；热榜走知乎 Secret
import { sceneFromChunk, MOCK_SCENE_TEXT } from '../server/prompt.js';
import { SENSITIVE_WORDS } from '../public/js/data.js';
import { runStoryPipeline, deepseekConfig, makeRateLimiter, authHeaders, ZHIHU_BASE } from './share.js';

const enc = new TextEncoder();
const sleep = ms => new Promise(r => setTimeout(r, ms));

// /api/story 限流（Issue #3）：isolate 级按 IP 滑动窗口，防脚本刷爆直答额度
const allowStory = makeRateLimiter({ windowMs: 60_000, max: 10 });

const jsonResp = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8' },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/story' && request.method === 'POST') {
      if (env.ZHIHU_MOCK !== '1' && !allowStory(request.headers.get('cf-connecting-ip') || '_')) {
        return jsonResp({ error: 'RATE_LIMIT' }, 429);
      }
      return story(request, env);
    }
    if (url.pathname === '/api/hotlist') return hotlist(env);
    if (url.pathname === '/api/dev') return jsonResp({ allowed: env.ALLOW_DEV_UI === '1' });
    return env.ASSETS.fetch(request);
  },
};

async function story(request, env) {
  const ctx = await request.json().catch(() => ({}));
  const stream = new ReadableStream({
    async start(controller) {
      const push = obj => controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
      try {
        if (env.ZHIHU_MOCK === '1') {
          await mockStory(push);
        } else if (!env.DEEPSEEK_API_KEY) {
          push({ error: 'NO_SECRET' });
        } else {
          // DeepSeek 三段式管线（导演→作家流式→编辑，不过关返工一次）
          const scene = await runStoryPipeline({
            ctx,
            config: deepseekConfig(env),
            emitText: t => push({ t }),
            words: SENSITIVE_WORDS,
            onStage: s => push({ stage: s }),
            onReset: () => push({ reset: 1 }),
          });
          push({ scene });
        }
      } catch {
        try { push({ error: 'STREAM' }); } catch { /* controller 已关 */ }
      }
      controller.enqueue(enc.encode('data: [DONE]\n\n'));
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
}

async function mockStory(push) {
  const scene = sceneFromChunk(MOCK_SCENE_TEXT);
  for (let i = 0; i < scene.text.length; i += 24) {
    push({ t: scene.text.slice(i, i + 24) });
    await sleep(30);
  }
  push({ scene });
}

// 热榜：isolate 级缓存 1 小时（额度 100 次/天）
let hotCache = { at: 0, items: [] };
async function hotlist(env) {
  const j = (data, status = 200) => new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  if (!env.ZHIHU_ACCESS_SECRET) return j({ items: [] });
  if (Date.now() - hotCache.at < 3600_000 && hotCache.items.length) return j({ items: hotCache.items });
  try {
    const r = await fetch(`${ZHIHU_BASE}/api/v1/content/hot_list`, { headers: authHeaders(env.ZHIHU_ACCESS_SECRET) });
    if (!r.ok) return j({ items: [] });
    const d = await r.json();
    const items = (d?.Data?.Items || d?.Items || []).map(i => ({ title: i.Title, url: i.Url, summary: i.Summary || '' }));
    if (items.length) hotCache = { at: Date.now(), items };
    return j({ items });
  } catch {
    return j({ items: [] });
  }
}
