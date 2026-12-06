// 纯逻辑共享层：Node 服务端与 Cloudflare Worker 共用（无运行时依赖）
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
