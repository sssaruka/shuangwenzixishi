// 纯逻辑共享层：Node 服务端与 Cloudflare Worker 共用（无运行时依赖）
import { buildDirectorMessages, buildNovelistMessages, buildEditorMessages, sceneFromChunk } from '../server/prompt.js';

// 上游 SSE 解析：从 OpenAI 风格帧里累积 content 全文
export function makeUpstreamAccumulator() {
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

// 文本转发状态机：识别 "text":" 后增量转义 JSON 字符串并转发纯文本
export function makeTextForwarder(emit) {
  let pre = '';
  let inText = false;
  let escaped = false;
  let uni = null;
  let closed = false;
  return chunk => {
    let out = '';
    for (const ch of chunk) {
      if (closed) break;
      if (!inText) {
        pre += ch;
        if (/"text"\s*:\s*"$/ .test(pre)) { inText = true; pre = ''; }
        else if (pre.length > 64) pre = pre.slice(-32);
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
        else out += ch;
        continue;
      }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === '"') { closed = true; break; }
      out += ch;
    }
    if (out) emit(out);
  };
}

// 统一鉴权头：Bearer + 秒级时间戳
export function authHeaders(secret, extra = {}) {
  return {
    Authorization: `Bearer ${secret}`,
    'X-Request-Timestamp': String(Math.floor(Date.now() / 1000)),
    ...extra,
  };
}

// 敏感词闸门（内容安全前置，Issue #2）：流式转发前滑窗检测。
// 每次只放出结尾留 maxLen-1 字符的安全前缀；检测针对完整缓冲（含"起点在已放出
// 区域、终点在暂留区"的跨边界词）——只查安全前缀会漏掉这类词的首字。
// 命中即停：词本身与后续内容不再上屏，由上层抛 SENSITIVE → 客户端走兜底幕。
export function makeSensitiveGate(emit, words = []) {
  const maxLen = words.reduce((m, w) => Math.max(m, String(w).length), 1);
  let buf = '';
  let hit = false;
  const hits = s => words.some(w => s.includes(w));
  return {
    push(t) {
      if (hit) return;
      buf += t;
      if (hits(buf)) { hit = true; return; }
      const safe = buf.slice(0, Math.max(0, buf.length - maxLen + 1));
      if (safe) { emit(safe); buf = buf.slice(safe.length); }
    },
    flush() {
      if (hit || !buf) return;
      if (hits(buf)) { hit = true; return; }
      emit(buf);
      buf = '';
    },
    get hit() { return hit; },
  };
}

// 滑动窗口限流器（Issue #3）：进程/isolate 级，够挡脚本刷额度；时钟可注入便于测试
export function makeRateLimiter({ windowMs = 60_000, max = 10, now = Date.now } = {}) {
  const hits = new Map(); // key -> 时间戳数组
  return key => {
    const t = now();
    const arr = (hits.get(key) || []).filter(x => t - x < windowMs);
    arr.push(t);
    hits.set(key, arr);
    if (hits.size > 1000) { // 防内存膨胀：顺手清过期键
      for (const [k, v] of hits) {
        if (!v.some(x => t - x < windowMs)) hits.delete(k);
      }
    }
    return arr.length <= max;
  };
}

export const ZHIHU_BASE = 'https://developer.zhihu.com';

// ---------- DeepSeek 三段式剧情管线（剧情导演 → 网文作家 → 责任编辑）----------
// 密钥只从 env 读（DEEPSEEK_API_KEY），绝不写进代码库；热榜仍走知乎 Secret。
export function deepseekConfig(env = {}) {
  return {
    baseUrl: env.DEEPSEEK_BASE || 'https://api.deepseek.com',
    apiKey: env.DEEPSEEK_API_KEY || '',
    model: env.DEEPSEEK_MODEL || 'deepseek-flash', // DeepSeek-V4.1-Flash 的 API model id
  };
}

// 宽松 JSON 提取：剥围栏/前后杂质（导演规划与编辑裁决用）
export function parseLooseJson(text) {
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('bad json');
  return JSON.parse(m[0]);
}

const coded = code => Object.assign(new Error(code), { code });

// 管线流程：① 导演出规划（不上屏）→ ② 作家按规划流式写正文（敏感词闸门）
// → ③ 编辑评分；不过关带意见返工一次（返工前通知客户端清屏重写）。
// 两轮仍未达线但无强制问题时放行最后一稿，避免阻塞游戏；强制问题 → 抛 EDITOR 走兜底。
export async function runStoryPipeline({ ctx, config, emitText, words = [], onStage = () => {}, onReset = () => {}, fetchImpl = fetch }) {
  const call = async (messages, { stream = false, maxTokens = 3000, effort = null } = {}) => {
    const body = { model: config.model, messages, stream, max_tokens: maxTokens };
    if (effort) body.reasoning_effort = effort; // V4.1 flash 支持档位：JSON 类任务用 low 防思维链吃光 max_tokens
    const r = await fetchImpl(`${config.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!r || !r.body) throw coded('UPSTREAM');
    if (r.status === 429) throw coded('QUOTA'); // DeepSeek 限流/欠费
    if (!r.ok) throw Object.assign(new Error(`UPSTREAM HTTP ${r.status}`), { code: 'UPSTREAM' });
    return r;
  };

  // 非流式响应：从 chat completion 外壳里取 message.content，再宽松解析 JSON
  const chatContent = async r => {
    const d = await r.json().catch(() => null);
    return (d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '';
  };

  onStage('director');
  const dResp = await call(buildDirectorMessages(ctx), { maxTokens: 3000, effort: 'low' });
  const framework = parseLooseJson(await chatContent(dResp));

  let lastScene = null;
  let issues = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    onStage(attempt === 1 ? 'writer' : 'revise');
    if (attempt > 1) onReset(); // 上一稿已上屏，返工前让阅读器清空
    const scene = await writeScene(call, ctx, framework, issues, emitText, words);
    lastScene = scene;
    onStage('editor');
    const eResp = await call(buildEditorMessages(ctx, scene), { maxTokens: 3000, effort: 'low' }); // low 档防思维链吃光 max_tokens 致裁决截断
    let verdict;
    try {
      verdict = parseLooseJson(await chatContent(eResp));
    } catch {
      verdict = null; // 裁决不可解析 → 放行，不阻塞游戏
    }
    attachMeta(scene, framework, verdict);
    if (!verdict || verdict.pass) return scene;
    issues = (verdict.issues || []).slice(0, 5);
    if (attempt === 2 && (verdict.forced_fail || []).length) throw coded('EDITOR');
  }
  return lastScene;
}

// 把编辑评分（玩家可见的章节质量）与导演伏笔挂到 scene 上随帧下发
function attachMeta(scene, framework, verdict) {
  scene.quality = verdict && Number.isFinite(Number(verdict.total))
    ? { total: Math.round(Number(verdict.total)), dims: verdict.dims || null }
    : null;
  scene.foreshadowing = String((framework && framework.foreshadowing) || '').slice(0, 80);
}

async function writeScene(call, ctx, framework, issues, emitText, words) {
  const upstream = await call(buildNovelistMessages(ctx, framework, issues), { stream: true, maxTokens: 6000 });
  // 敏感词前置闸门：滑窗检测，命中即断流，词本身不再上屏（终检兜底保留）
  const gate = makeSensitiveGate(emitText, words);
  const acc = makeUpstreamAccumulator();
  const fwd = makeTextForwarder(t => gate.push(t));
  const reader = upstream.body.getReader();
  const dec = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const delta = acc.push(dec.decode(value, { stream: true }));
    if (delta) {
      fwd(delta);
      if (gate.hit) {
        try { await reader.cancel(); } catch { /* 上游已结束 */ }
        throw coded('SENSITIVE');
      }
    }
  }
  gate.flush();
  if (gate.hit) throw coded('SENSITIVE');
  const scene = sceneFromChunk(acc.full || '');
  if (words.some(w => scene.text.includes(w))) throw coded('SENSITIVE');
  return scene;
}
