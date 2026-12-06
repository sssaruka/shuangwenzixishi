// 零依赖 Node 服务：静态托管 + /api/story(SSE) + /api/hotlist
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as zhihu from './zhihu.js';
import { buildMessages, sceneFromChunk, MOCK_SCENE_TEXT } from './prompt.js';
import { hitsSensitive } from '../public/js/data.js'; // 服务端二道过滤（双侧防线）

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, '..', 'public');
const PORT = process.env.PORT || 8080;

// 极简 .env 加载（零依赖；真实环境变量优先）
try {
  for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
} catch { /* 无 .env 则跳过 */ }

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

function json(res, obj, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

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

async function serveStatic(pathname, res) {
  let p = decodeURIComponent(pathname);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) return json(res, { error: 'forbidden' }, 403);
  try {
    const data = await fsp.readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  } catch {
    json(res, { error: 'not found' }, 404);
  }
}

// ===== 上游 SSE 解析：从 OpenAI 风格帧里累积 content 全文 =====
function makeUpstreamAccumulator() {
  let buf = '';
  const acc = {
    full: '',
    push(chunkStr) {
      buf += chunkStr;
      let out = '';
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
        try {
          out += JSON.parse(line.slice(6)).choices?.[0]?.delta?.content || '';
        } catch { /* 半帧等下一段 */ }
      }
      acc.full += out;
      return out;
    },
  };
  return acc;
}

// ===== 文本转发状态机：识别 "text":" 后增量转义 JSON 字符串并转发纯文本 =====
function makeTextForwarder(emit) {
  let pre = '';        // 还没进入 text 字段前的缓冲（找 "text":"）
  let inText = false;
  let escaped = false;
  let uni = null;      // \uXXXX 收集器
  let closed = false;
  return chunk => {
    let out = '';
    for (const ch of chunk) {
      if (closed) break;
      if (!inText) {
        pre += ch;
        const m = pre.match(/"text"\s*:\s*"$/);
        if (m) { inText = true; pre = ''; }
        else if (pre.length > 64) pre = pre.slice(-32); // 防爆
        continue;
      }
      if (uni !== null) {
        uni += ch;
        if (uni.length === 4) {
          out += String.fromCharCode(parseInt(uni, 16));
          uni = null;
        }
        continue;
      }
      if (escaped) {
        escaped = false;
        if (ch === 'n') out += '\n';
        else if (ch === 't') out += '\t';
        else if (ch === 'u') uni = '';
        else out += ch; // " \\ / 等
        continue;
      }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === '"') { closed = true; break; } // text 字段结束
      out += ch;
    }
    if (out) emit(out);
  };
}

// 应用层 SSE 协议：{"t":"增量文本"} → ... → {"scene":{完整幕}} 或 {"error":"PARSE"} → [DONE]
async function story(req, res) {
  let ctx;
  try {
    ctx = JSON.parse(await readBody(req) || '{}');
  } catch {
    return json(res, { error: 'BAD_BODY' }, 400);
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });

  if (process.env.ZHIHU_MOCK === '1') return mockStory(res);

  if (!process.env.ZHIHU_ACCESS_SECRET) {
    res.write(`data: ${JSON.stringify({ error: 'NO_SECRET' })}\n\n`); res.end(); return;
  }
  const upstream = await zhihu.chatStream({ messages: buildMessages(ctx) }).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body) {
    res.write(`data: ${JSON.stringify({ error: 'UPSTREAM' })}\n\n`); res.end(); return;
  }

  const acc = makeUpstreamAccumulator();
  const fwd = makeTextForwarder(t => res.write(`data: ${JSON.stringify({ t })}\n\n`));
  try {
    for await (const chunk of upstream.body) {
      const delta = acc.push(Buffer.from(chunk).toString('utf-8'));
      if (delta) fwd(delta);
    }
  } catch { /* 上游中断：尽力输出已收内容 */ }

  try {
    const scene = sceneFromChunk(acc.full || '');
    if (hitsSensitive(scene.text)) {
      res.write(`data: ${JSON.stringify({ error: 'SENSITIVE' })}\n\n`);
    } else {
      res.write(`data: ${JSON.stringify({ scene })}\n\n`);
    }
  } catch {
    res.write(`data: ${JSON.stringify({ error: 'PARSE' })}\n\n`);
  }
  res.write('data: [DONE]\n\n');
  res.end();
}

// mock：解析固定剧情，按文本增量帧推送（与真接口同构）
async function mockStory(res) {
  const scene = sceneFromChunk(MOCK_SCENE_TEXT);
  const CHUNK = 24;
  for (let i = 0; i < scene.text.length; i += CHUNK) {
    res.write(`data: ${JSON.stringify({ t: scene.text.slice(i, i + CHUNK) })}\n\n`);
    await new Promise(r => setTimeout(r, 30));
  }
  res.write(`data: ${JSON.stringify({ scene })}\n\n`);
  res.write('data: [DONE]\n\n');
  res.end();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/favicon.ico') {
      res.writeHead(302, { Location: '/assets/kanshan/kanshan-1.jpg' });
      return res.end();
    }
    if (url.pathname === '/api/hotlist') {
      const hot = await zhihu.getHotList();
      return json(res, { items: hot.items });
    }
    if (url.pathname === '/api/story' && req.method === 'POST') return await story(req, res);
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, { error: 'method' }, 405);
    return await serveStatic(url.pathname, res);
  } catch (e) {
    json(res, { error: String(e.message || e) }, 502);
  }
});

server.listen(PORT, () => console.log(`[app] http://localhost:${PORT} mock=${process.env.ZHIHU_MOCK === '1'}`));
