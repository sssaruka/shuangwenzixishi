// Cloudflare Worker 入口：静态资源（Assets）+ /api/story(SSE) + /api/hotlist
// 密钥存 Worker Secret（wrangler secret put ZHIHU_ACCESS_SECRET），绝不进代码库
import { buildMessages, sceneFromChunk, MOCK_SCENE_TEXT } from '../server/prompt.js';
import { hitsSensitive, SENSITIVE_WORDS } from '../public/js/data.js';
import { makeUpstreamAccumulator, makeTextForwarder, makeSensitiveGate, makeRateLimiter, authHeaders, ZHIHU_BASE } from './share.js';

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
        } else if (!env.ZHIHU_ACCESS_SECRET) {
          push({ error: 'NO_SECRET' });
        } else {
          const upstream = await fetch(`${ZHIHU_BASE}/v1/chat/completions`, {
            method: 'POST',
            headers: authHeaders(env.ZHIHU_ACCESS_SECRET, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              model: env.ZHIHU_MODEL || 'zhida-agent',
              messages: buildMessages(ctx),
              stream: true,
            }),
          }).catch(() => null);
          if (!upstream || !upstream.body) {
            push({ error: 'UPSTREAM' });
          } else if (upstream.status === 429) {
            push({ error: 'QUOTA' }); // 直答额度耗尽
          } else if (!upstream.ok) {
            push({ error: 'UPSTREAM' });
          } else {
            // 敏感词前置闸门：命中即断流，词本身不再上屏（终检兜底保留）
            const gate = makeSensitiveGate(t => push({ t }), SENSITIVE_WORDS);
            const acc = makeUpstreamAccumulator();
            const fwd = makeTextForwarder(t => gate.push(t));
            const reader = upstream.body.getReader();
            const dec = new TextDecoder();
            let aborted = false;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              const delta = acc.push(dec.decode(value, { stream: true }));
              if (delta) {
                fwd(delta);
                if (gate.hit) {
                  try { await reader.cancel(); } catch { /* 上游已结束 */ }
                  push({ error: 'SENSITIVE' });
                  aborted = true;
                  break;
                }
              }
            }
            if (!aborted) {
              gate.flush();
              try {
                const scene = sceneFromChunk(acc.full || '');
                if (gate.hit || hitsSensitive(scene.text)) push({ error: 'SENSITIVE' });
                else push({ scene });
              } catch {
                push({ error: 'PARSE' });
              }
            }
          }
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
