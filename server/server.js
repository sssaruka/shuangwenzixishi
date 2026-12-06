// Node 开发/备用服务器：http 薄壳 + 共享路由层 + SSE 流式
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { route, generateStory } from './router.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 极简 .env 加载（零依赖；真实环境变量优先）
try {
  for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
} catch { /* 无 .env 则跳过 */ }

const PORT = process.env.PORT || 9000; // HTTP 云函数平台标准端口；本地 .env 可覆盖

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    const bodyString = req.method === 'POST' ? await readBody(req) : '';
    const r = await route({ method: req.method, pathname: url.pathname, bodyString });
    if (r.sse) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
      const push = obj => res.write(`data: ${JSON.stringify(obj)}\n\n`);
      try {
        const scene = await generateStory(r.ctx, t => push({ t }), {
          secret: process.env.ZHIHU_ACCESS_SECRET,
          mock: process.env.ZHIHU_MOCK === '1',
          model: process.env.ZHIHU_MODEL,
          llmKey: process.env.LLM_API_KEY,
          llmBase: process.env.LLM_BASE_URL,
          llmModel: process.env.LLM_MODEL,
        });
        push({ scene });
      } catch (e) {
        push({ error: e.code || 'ERR' });
      }
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }
    res.writeHead(r.status, r.headers);
    res.end(r.body);
  } catch (e) {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: String(e.message || e) }));
  }
});

server.listen(PORT, '0.0.0.0', () => console.log(`[app] listening on 0.0.0.0:${PORT} mock=${process.env.ZHIHU_MOCK === '1'}`));
