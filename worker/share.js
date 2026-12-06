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

export const ZHIHU_BASE = 'https://developer.zhihu.com';
