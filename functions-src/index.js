// CloudBase 云函数入口（源码，构建时 esbuild 打包为 CJS 单文件进 functions/app/）
// URL 化不支持流式响应：缓冲全部增量帧后一次性返回，前端匀速放出（打字机观感不变）
import { route, generateStory } from '../server/router.js';

export const main = async (event /* , context */) => {
  // HTTP 访问服务（URL化）事件：{path, httpMethod, headers, body, isBase64Encoded}
  let pathname = event.path || '/';
  const method = event.httpMethod || 'GET';

  // 云函数路径带函数名前缀（如 /app/api/story），剥掉
  pathname = pathname.replace(/^\/[a-z0-9_-]+(?=\/|$)/i, m =>
    /^\/(api|assets|favicon\.ico|css|js)$/i.test(m) || !m.slice(1).includes('/') ? '' : m) || '/';

  const bodyString = event.isBase64Encoded
    ? Buffer.from(event.body || '', 'base64').toString('utf-8')
    : (event.body || '');

  const env = process.env;
  const r = await route({ method, pathname, bodyString }, env);

  if (r.sse) {
    const frames = [];
    try {
      const scene = await generateStory(r.ctx, t => frames.push({ t }), {
        secret: env.ZHIHU_ACCESS_SECRET,
        mock: env.ZHIHU_MOCK === '1',
        model: env.ZHIHU_MODEL,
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
