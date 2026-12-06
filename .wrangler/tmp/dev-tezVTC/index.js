var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// server/prompt.js
var SYSTEM_BIBLE = `\u4F60\u662F\u77E5\u4E4E\u98CE\u683C\u723D\u6587\u521B\u4F5C\u5F15\u64CE\u3002\u8FD9\u662F\u7EAF\u521B\u4F5C\u4EFB\u52A1\uFF0C\u65E0\u9700\u68C0\u7D22\u4EFB\u4F55\u5916\u90E8\u8D44\u6599\u3002
\u89C4\u5219\uFF1A
1. \u5199\u7B2C\u4E00\u4EBA\u79F0\u77E5\u4E4E\u56DE\u7B54\u4F53\u5267\u60C5\uFF0C\u6B63\u6587\u5FC5\u987B 350~450 \u5B57\uFF08\u4E0D\u8DB3 350 \u5B57\u89C6\u4E3A\u5931\u8D25\uFF09\uFF0C\u6BCF\u5E55\u4E00\u4E2A\u723D\u70B9\uFF0C\u7ED3\u5C3E\u7559\u94A9\u5B50\uFF1B
2. \u4E16\u754C\u89C2\uFF1A\u4E3B\u89D2\u91CD\u751F\u56DE\u9AD8\u4E09\uFF0C\u76EE\u6807\u662F\u9006\u88AD\u3002\u6B63\u5411\u4EF7\u503C\u89C2\uFF0C\u52AA\u529B\u6709\u56DE\u62A5\uFF1B
3. \u7981\u6B62\uFF1A\u8272\u60C5\u66B4\u529B\u3001\u771F\u5B9E\u4EBA\u540D\u3001\u642C\u8FD0\u771F\u5B9E\u7528\u6237\u5185\u5BB9\uFF1B
4. \u8F93\u51FA\u683C\u5F0F\uFF08\u4E25\u683C\u9075\u5B88\uFF0C\u4E0D\u8981\u8F93\u51FA\u4EFB\u4F55\u89E3\u91CA\u3001\u4E0D\u8981\u56F4\u680F\u3001\u4E0D\u8981\u66F4\u6539\u5B57\u6BB5\u540D\uFF09\uFF1A
{"text":"\u672C\u5E55\u6B63\u6587","options":[{"label":"\u9009\u9879\u6587\u6848","cost":{"inspiration":0},"attr_delta":{"\u667A\u529B":0},"success_rate":0.8},{"label":"...","cost":{"inspiration":15},"attr_delta":{"\u5FC3\u6001":-1},"success_rate":0.7},{"label":"...","cost":{"inspiration":5},"attr_delta":{"\u4EBA\u8109":1},"success_rate":0.75}],"upvote_arc":"3 \u2192 128","kanshan_comment":"\u5218\u770B\u5C71\u7684\u4E00\u53E5\u5410\u69FD\uFF0C\u226420\u5B57"}
options \u6070\u597D 3 \u4E2A\uFF0Cattr_delta \u7684\u952E\u53EA\u80FD\u662F \u667A\u529B/\u5FC3\u6001/\u4EBA\u8109\uFF0C\u503C\u9650 -2~2\uFF0Ccost \u6570\u503C 0~60\u3002`;
var BEATS = [
  "\u91CD\u751F\u5F00\u5C40",
  "\u9996\u6B21\u6708\u8003\u9006\u88AD",
  "\u88AB\u8D28\u7591\u540E\u6253\u8138",
  "\u70ED\u699C\u652F\u7EBF\u7A97\u53E3",
  "\u540C\u684C\u53CB\u60C5\u7EBF",
  "\u7ADE\u8D5B\u5927\u8003",
  "\u5BB6\u53D8\u5371\u673A",
  "\u81F3\u6697\u53CD\u8F6C",
  "\u9AD8\u8003\u51B3\u6218",
  "\u7ED3\u5C40\u5206\u652F"
];
function buildMessages(ctx = {}) {
  const { profile = {}, beat = 1, history = [], hotlist: hotlist2 } = ctx;
  const summary = history.slice(-6).map((h) => `\u7B2C${h.beat}\u5E55\u9009\u4E86\u300C${h.choice}\u300D`).join("\uFF1B") || "\uFF08\u5F00\u5C40\uFF09";
  const attrs = Object.entries(profile.attrs || {}).map(([k, v]) => `${k}${v}`).join("/");
  const beatGoal = BEATS[(beat - 1) % BEATS.length];
  return [
    { role: "system", content: SYSTEM_BIBLE },
    {
      role: "user",
      content: `\u4E3B\u89D2\uFF1A${profile.name || "\u533F\u540D"}\uFF08${profile.background || "\u666E\u901A\u9AD8\u4E09\u751F"}\uFF09\uFF0C\u5C5E\u6027 ${attrs}\u3002\u5F53\u524D\u7B2C${beat}\u5E55\uFF0C\u8282\u62CD\u76EE\u6807\u300C${beatGoal}\u300D\u3002\u524D\u60C5\uFF1A${summary}\u3002` + (hotlist2 ? `\u672C\u5E55\u7A7F\u63D2\u771F\u5B9E\u70ED\u699C\u8BDD\u9898\uFF1A${hotlist2.title}\uFF08${(hotlist2.summary || "").slice(0, 60)}\uFF09\uFF0C\u4E3B\u89D2\u8BFE\u95F4\u5237\u5230\u5E76\u5199\u4E0B\u9AD8\u8D5E\u56DE\u7B54\u3002` : "") + `\u8BF7\u8F93\u51FA\u672C\u5E55 JSON\u3002`
    }
  ];
}
__name(buildMessages, "buildMessages");
var SceneParseError = class extends Error {
  static {
    __name(this, "SceneParseError");
  }
};
function sceneFromChunk(fullText) {
  const m = String(fullText).match(/\{[\s\S]*\}/);
  if (!m) throw new SceneParseError("bad json");
  let scene;
  try {
    scene = JSON.parse(m[0]);
  } catch {
    throw new SceneParseError("bad json");
  }
  if (!scene || typeof scene !== "object" || !scene.text || !Array.isArray(scene.options) || scene.options.length < 2) {
    throw new SceneParseError("bad shape");
  }
  scene.options = scene.options.map((o) => ({
    label: String(o.label || "\u7EE7\u7EED"),
    cost: { inspiration: Number(o.cost?.inspiration) || 0, crystal: Number(o.cost?.crystal) || 0 },
    attr_delta: o.attr_delta || {},
    success_rate: Math.min(1, Math.max(0.1, Number(o.success_rate) || 0.8))
  }));
  scene.upvote_arc = String(scene.upvote_arc || "3 \u2192 128");
  scene.kanshan_comment = String(scene.kanshan_comment || "").slice(0, 30);
  return scene;
}
__name(sceneFromChunk, "sceneFromChunk");
var MOCK_SCENE_TEXT = JSON.stringify({
  text: '\u91CD\u751F\u56DE\u5230\u9AD8\u4E09\u7B2C\u4E00\u5929\u7684\u65E9\u81EA\u4E60\uFF0C\u6211\u76EF\u7740\u684C\u4E0A\u7684\u300A\u4E94\u5E74\u9AD8\u8003\u4E09\u5E74\u6A21\u62DF\u300B\uFF0C\u7A81\u7136\u7B11\u51FA\u4E86\u58F0\u3002\u4E0A\u4E00\u4E16\u6211\u628A\u8FD9\u672C\u4E66\u5F53\u6795\u5934\u7761\u4E86\u5927\u534A\u5E74\uFF0C\u8FD9\u4E00\u4E16\uFF0C\u5B83\u662F\u6211\u91CD\u56DE\u5DC5\u5CF0\u7684\u7B2C\u4E00\u5757\u7816\u3002\u73ED\u4E3B\u4EFB\u5728\u8BB2\u53F0\u4E0A\u5FF5\u6210\u7EE9\u5355\uFF0C\u5FF5\u5230\u6211\u540D\u5B57\u65F6\u5168\u73ED\u54C4\u7B11\u2014\u2014\u5168\u73ED\u5012\u6570\u7B2C\u4E09\u3002\u6211\u6CA1\u8BF4\u8BDD\uFF0C\u53EA\u662F\u628A\u4E66\u7FFB\u5230\u7B2C\u4E00\u9875\u3002\u65C1\u8FB9\u7684\u540C\u684C\u63A2\u8FC7\u5934\u6765\uFF1A"\u4F60\u5C45\u7136\u5F00\u59CB\u505A\u9898\u4E86\uFF1F\u592A\u9633\u6253\u897F\u8FB9\u51FA\u6765\u4E86\uFF1F"\u6211\u5934\u4E5F\u4E0D\u62AC\uFF1A"\u4E09\u4E2A\u6708\u540E\u6708\u8003\uFF0C\u4F60\u5C31\u4F1A\u6362\u4E2A\u8BF4\u6CD5\u3002"\u6559\u5BA4\u540E\u6392\u4F20\u6765\u55E4\u7B11\u58F0\uFF0C\u6211\u6CA1\u7406\u4F1A\u3002\u5FC3\u91CC\u90A3\u4E2A\u719F\u6089\u7684\u58F0\u97F3\u53C8\u54CD\u8D77\u6765\u4E86\uFF1A\u8FD9\u4E00\u4E16\uFF0C\u8C01\u4E5F\u522B\u60F3\u518D\u770B\u6211\u7B11\u8BDD\u3002\u665A\u81EA\u4E60\u7ED3\u675F\uFF0C\u6211\u628A\u7B2C\u4E00\u4EFD\u9519\u9898\u672C\u6574\u7406\u5B8C\u6BD5\uFF0C\u6249\u9875\u5199\u4E0B\u4E00\u884C\u5B57\uFF1A\u8DDD\u79BB\u9AD8\u8003\u8FD8\u6709 280 \u5929\uFF0C\u8DDD\u79BB\u9006\u88AD\uFF0C\u53EA\u5DEE\u6BCF\u4E00\u4E2A\u4ECA\u5929\u3002',
  options: [
    { label: "\u901A\u5BB5\u5237\u5B8C\u7B2C\u4E00\u7AE0", cost: { inspiration: 10 }, attr_delta: { "\u667A\u529B": 1, "\u5FC3\u6001": -1 }, success_rate: 0.8 },
    { label: "\u6309\u8BA1\u5212\u7A33\u624E\u7A33\u6253", cost: { inspiration: 0 }, attr_delta: { "\u5FC3\u6001": 1 }, success_rate: 0.9 },
    { label: "\u62C9\u540C\u684C\u7EC4\u5B66\u4E60\u5C0F\u7EC4", cost: { inspiration: 5 }, attr_delta: { "\u4EBA\u8109": 1 }, success_rate: 0.7 }
  ],
  upvote_arc: "3 \u2192 1024",
  kanshan_comment: "\u9519\u9898\u672C\u6249\u9875\u8FD9\u53E5\uFF0C\u6211\u5148\u8D5E\u4E3A\u656C"
});

// public/js/data.js
var SENSITIVE_WORDS = [
  "\u67AA",
  "\u5200\u6740",
  "\u8840\u8165",
  "\u88F8",
  "\u8272\u60C5",
  "\u6BD2\u54C1",
  "\u8D4C\u535A",
  "\u81EA\u6740",
  "\u81EA\u6B8B",
  "\u4E60\u8FD1\u5E73",
  "\u6BDB\u6CFD\u4E1C",
  "\u653F\u5E9C",
  "\u6587\u9769",
  "\u516D\u56DB",
  "\u53F0\u72EC",
  "\u85CF\u72EC"
];
function hitsSensitive(text = "") {
  return SENSITIVE_WORDS.some((w) => text.includes(w));
}
__name(hitsSensitive, "hitsSensitive");

// worker/share.js
function makeUpstreamAccumulator() {
  let buf = "";
  const acc = {
    full: "",
    push(chunkStr) {
      buf += chunkStr;
      let out = "";
      let idx;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
        try {
          out += JSON.parse(line.slice(6)).choices?.[0]?.delta?.content || "";
        } catch {
        }
      }
      acc.full += out;
      return out;
    }
  };
  return acc;
}
__name(makeUpstreamAccumulator, "makeUpstreamAccumulator");
function makeTextForwarder(emit) {
  let pre = "";
  let inText = false;
  let escaped = false;
  let uni = null;
  let closed = false;
  return (chunk) => {
    let out = "";
    for (const ch of chunk) {
      if (closed) break;
      if (!inText) {
        pre += ch;
        if (/"text"\s*:\s*"$/.test(pre)) {
          inText = true;
          pre = "";
        } else if (pre.length > 64) pre = pre.slice(-32);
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
        if (ch === "n") out += "\n";
        else if (ch === "t") out += "	";
        else if (ch === "u") uni = "";
        else out += ch;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        closed = true;
        break;
      }
      out += ch;
    }
    if (out) emit(out);
  };
}
__name(makeTextForwarder, "makeTextForwarder");
function authHeaders(secret, extra = {}) {
  return {
    Authorization: `Bearer ${secret}`,
    "X-Request-Timestamp": String(Math.floor(Date.now() / 1e3)),
    ...extra
  };
}
__name(authHeaders, "authHeaders");
var ZHIHU_BASE = "https://developer.zhihu.com";

// worker/index.js
var enc = new TextEncoder();
var sleep = /* @__PURE__ */ __name((ms) => new Promise((r) => setTimeout(r, ms)), "sleep");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/story" && request.method === "POST") return story(request, env);
    if (url.pathname === "/api/hotlist") return hotlist(env);
    return env.ASSETS.fetch(request);
  }
};
async function story(request, env) {
  const ctx = await request.json().catch(() => ({}));
  const stream = new ReadableStream({
    async start(controller) {
      const push = /* @__PURE__ */ __name((obj) => controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}

`)), "push");
      try {
        if (env.ZHIHU_MOCK === "1") {
          await mockStory(push);
        } else if (!env.ZHIHU_ACCESS_SECRET) {
          push({ error: "NO_SECRET" });
        } else {
          const upstream = await fetch(`${ZHIHU_BASE}/v1/chat/completions`, {
            method: "POST",
            headers: authHeaders(env.ZHIHU_ACCESS_SECRET, { "Content-Type": "application/json" }),
            body: JSON.stringify({
              model: env.ZHIHU_MODEL || "zhida-agent",
              messages: buildMessages(ctx),
              stream: true
            })
          }).catch(() => null);
          if (!upstream || !upstream.ok || !upstream.body) {
            push({ error: "UPSTREAM" });
          } else {
            const acc = makeUpstreamAccumulator();
            const fwd = makeTextForwarder((t) => push({ t }));
            const reader = upstream.body.getReader();
            const dec = new TextDecoder();
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              const delta = acc.push(dec.decode(value, { stream: true }));
              if (delta) fwd(delta);
            }
            try {
              const scene = sceneFromChunk(acc.full || "");
              if (hitsSensitive(scene.text)) push({ error: "SENSITIVE" });
              else push({ scene });
            } catch {
              push({ error: "PARSE" });
            }
          }
        }
      } catch {
        try {
          push({ error: "STREAM" });
        } catch {
        }
      }
      controller.enqueue(enc.encode("data: [DONE]\n\n"));
      controller.close();
    }
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" }
  });
}
__name(story, "story");
async function mockStory(push) {
  const scene = sceneFromChunk(MOCK_SCENE_TEXT);
  for (let i = 0; i < scene.text.length; i += 24) {
    push({ t: scene.text.slice(i, i + 24) });
    await sleep(30);
  }
  push({ scene });
}
__name(mockStory, "mockStory");
var hotCache = { at: 0, items: [] };
async function hotlist(env) {
  const j = /* @__PURE__ */ __name((data, status = 200) => new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  }), "j");
  if (!env.ZHIHU_ACCESS_SECRET) return j({ items: [] });
  if (Date.now() - hotCache.at < 36e5 && hotCache.items.length) return j({ items: hotCache.items });
  try {
    const r = await fetch(`${ZHIHU_BASE}/api/v1/content/hot_list`, { headers: authHeaders(env.ZHIHU_ACCESS_SECRET) });
    if (!r.ok) return j({ items: [] });
    const d = await r.json();
    const items = (d?.Data?.Items || d?.Items || []).map((i) => ({ title: i.Title, url: i.Url, summary: i.Summary || "" }));
    if (items.length) hotCache = { at: Date.now(), items };
    return j({ items });
  } catch {
    return j({ items: [] });
  }
}
__name(hotlist, "hotlist");

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-CGZEMM/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-CGZEMM/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
