// CloudBase 云函数入口（源码，构建时 esbuild 打包为 CJS 单文件进 functions/app/）
// URL 化不支持流式响应：缓冲全部增量帧后一次性返回，前端匀速放出（打字机观感不变）
import { route, generateStory } from '../server/router.js';
import { deepseekConfig } from '../worker/share.js';

// 云函数网关会在路径前加函数名前缀（如 /web/api/story）。应用自身的根路径固定为
// api/assets/css/js；首段不属于这些根时视为网关前缀剥掉。带点的文件名
// （/index.html、/favicon.ico）不含于 [a-z0-9_-]，天然不会被误剥。
const APP_ROOTS = new Set(['api', 'assets', 'css', 'js']);
export function stripGatewayPrefix(pathname) {
  const stripped = String(pathname || '/').replace(/^\/([a-z0-9_-]+)(?=\/|$)/i, (m, seg) =>
    APP_ROOTS.has(seg.toLowerCase()) ? m : '');
  return stripped || '/';
}

export const main = async (event /* , context */) => {
  // HTTP 访问服务（URL化）事件：{path, httpMethod, headers, body, isBase64Encoded}
  const pathname = stripGatewayPrefix(event.path || '/');
  const method = event.httpMethod || 'GET';

  const bodyString = event.isBase64Encoded
    ? Buffer.from(event.body || '', 'base64').toString('utf-8')
    : (event.body || '');

  const env = process.env;
  const r = await route({ method, pathname, bodyString }, env);

  if (r.sse) {
    const frames = [];
    try {
      const scene = await generateStory(r.ctx, t => frames.push({ t }), {
        config: deepseekConfig(env),
        mock: env.ZHIHU_MOCK === '1',
        onEvent: o => frames.push(o), // {stage}/{reset} 阶段事件
      });
      frames.push({ scene });
    } catch (e) {
      frames.push({ error: e.code || 'ERR' });
    }
    return sseResp(frames);
  }

  const isBuf = Buffer.isBuffer(r.body);
  return {
    statusCode: r.status,
    headers: r.headers,
    body: isBuf ? r.body.toString('base64') : String(r.body),
    isBase64Encoded: isBuf,
  };
};

function sseResp(frames) {
  const body = frames.map(o => `data: ${JSON.stringify(o)}\n\n`).join('') + 'data: [DONE]\n\n';
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' },
    body,
    isBase64Encoded: false,
  };
}
