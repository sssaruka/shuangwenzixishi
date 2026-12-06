# 《爽文自习室》Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 24 小时内交付可公网游玩的「番茄钟 × AI 爽文」Web 游戏（知乎黑客松 S3，截止 2026-12-07 10:00）。

**Architecture:** 纯静态前端（vanilla ES Modules，无构建）+ 单个零依赖 Node 服务端（静态托管 + `/api/story` SSE 代理直答 API + `/api/hotlist` 热榜代理带缓存），localStorage 存档。直答 API 故障时前端无缝切换内置兜底剧情。

**Tech Stack:** Node ≥18（本机 v24，内置 fetch / `node --test`），原生 ES Modules，无任何 npm 运行时依赖。知乎开放平台：直答 `POST /v1/chat/completions`（OpenAI 兼容、SSE）、热榜 `GET /api/v1/content/hot_list`，均 Bearer 鉴权。

**Spec:** `C:\Users\29478\Desktop\黑客松\《爽文自习室》策划案 v1.md`（数值、剧本节拍、兜底与砍单顺序以 spec 为准）

## Global Constraints

- 前端零构建、零 CDN 依赖（评委网络环境不可控）；服务端零 npm 依赖。
- 密钥只进环境变量（`.env`，已 gitignore）：`ZHIHU_ACCESS_SECRET`、`PORT`、`ZHIHU_MODEL`、`ZHIHU_MOCK`。
- 视觉：知乎蓝 `#0066FF`、白底、卡片圆角 8px；全部 UI 文案中文。
- AI 生成内容页脚固定显示「剧情由 AI 生成」。
- 存档 localStorage 键名空间 `zixishi.*`。
- 每个任务完成即 `git commit`（创作过程留痕是赛事合规要求）。
- 核心循环（专注→生成→选项→资源）任何情况下不砍；热榜支线是第一个可砍项（spec §8.2）。
- **用户动作项（与开发并行，尽快完成）**：① 到 <https://developer.zhihu.com/profile> 生成 Access Secret 交给开发（不进 git）；② 从[官方飞书手册](https://pcnsiq9mmnww.feishu.cn/wiki/W1DVwHiJSigXq1k6ys7cHTuOnBe)补下载「刘看山动态.zip」；③ 成员 B 按任务 6/7 的素材清单生图。

## File Structure

```
黑客松/                        ← git 仓库根
├── public/                   ← 前端静态根（部署单位）
│   ├── index.html            # 单页 5 屏：捏人/专注/阅读/结局/图鉴
│   ├── css/style.css
│   ├── js/
│   │   ├── main.js           # 屏幕路由 + 阶段状态机
│   │   ├── state.js          # 存档模型 + localStorage 读写
│   │   ├── economy.js        # 纯函数：结算/连击/消耗校验
│   │   ├── timer.js          # 纯函数：番茄钟状态机（可注入时钟）
│   │   ├── story.js          # SSE 拉取/解析/超时/兜底切换
│   │   ├── screens.js        # 5 个屏幕的 DOM 渲染
│   │   └── data.js           # 节拍表/背景三选一/兜底剧情/敏感词
│   └── assets/
│       ├── kanshan/          # 官方三视图（重命名）+ 动态素材（后补）
│       └── img/              # 成员 B 生图槽位（文件名约定，缺省用 CSS 渐变占位）
├── server/
│   ├── server.js             # http 服务：静态 + 两个 API 路由
│   ├── zhihu.js              # 知乎 API 封装 + 热榜缓存 + mock 模式
│   └── prompt.js             # 世界观 bible + 节拍表 + 上下文组装 + JSON 解析
├── tests/
│   ├── economy.test.js
│   ├── timer.test.js
│   └── prompt.test.js
├── package.json              # {"type":"module", scripts: dev/test}
├── .env / .gitignore
└── docs/superpowers/plans/   # 本计划
```

---

### Task 1: 仓库初始化与静态骨架

**Files:**
- Create: `.gitignore`, `package.json`, `public/index.html`, `public/css/style.css`, `public/js/{main,state,economy,timer,story,screens,data}.js`（空导出占位）, `server/server.js`（404 占位）
- Create: `public/assets/kanshan/kanshan-{1,2,3}.jpg`（从 `assets-src/看山三视图/` 拷贝重命名）

**Interfaces:**
- Produces: `npm run dev` → `http://localhost:8080` 显示带导航的空壳页；`npm test` 可运行（0 个文件也算过）。

- [ ] **Step 1: git init 与 .gitignore**

```gitignore
node_modules/
.env
*.zip
assets-src/
.claude/
```

```bash
cd "C:/Users/29478/Desktop/黑客松" && git init && git add .gitignore
```

- [ ] **Step 2: package.json**

```json
{
  "name": "shuangwen-zixishi",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "node server/server.js",
    "test": "node --test tests/"
  }
}
```

- [ ] **Step 3: index.html 骨架（5 屏 + 知乎风 CSS 变量）**

```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>爽文自习室</title>
<link rel="stylesheet" href="css/style.css">
</head>
<body>
<header id="topbar"><span class="logo">爽文自习室</span><span id="hud"></span></header>
<main>
  <section id="screen-create"  class="screen"></section>
  <section id="screen-focus"   class="screen" hidden></section>
  <section id="screen-break"   class="screen" hidden></section>
  <section id="screen-ending"  class="screen" hidden></section>
  <section id="screen-gallery" class="screen" hidden></section>
</main>
<footer id="ai-notice">剧情由 AI 生成，仅供娱乐</footer>
<script type="module" src="js/main.js"></script>
</body>
</html>
```

```css
/* style.css 头部（任务 6/7 补全组件样式） */
:root { --blue:#0066FF; --bg:#F6F6F6; --card:#FFFFFF; --ink:#121212; --sub:#8590A6; --radius:8px; }
* { box-sizing:border-box; }
body { margin:0; font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif; background:var(--bg); color:var(--ink); }
.screen { max-width:640px; margin:0 auto; padding:16px; }
.card { background:var(--card); border-radius:var(--radius); padding:16px; box-shadow:0 1px 3px rgba(18,18,18,.06); }
.btn { background:var(--blue); color:#fff; border:0; border-radius:var(--radius); padding:12px 24px; font-size:16px; cursor:pointer; }
.btn[disabled] { opacity:.4; cursor:not-allowed; }
```

- [ ] **Step 4: 素材拷贝 + 占位模块 + 404 服务**

```bash
mkdir -p public/assets/kanshan public/assets/img server tests
i=1; for f in assets-src/看山三视图/*.jpg; do cp "$f" "public/assets/kanshan/kanshan-$i.jpg"; i=$((i+1)); done
```

每个 `public/js/*.js` 写 `export {};` 占位。`server/server.js`：纯 `node:http`，暂只返回 404（Task 4 完成真实路由）。

- [ ] **Step 5: 冒烟验证**

Run: `npm run dev` 后访问 `http://localhost:8080`（此刻静态未接，预期 404 属正常，只验证服务启动无报错），`npm test` 无报错。

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: repo scaffold with kanshan assets"
```

---

### Task 2: 游戏状态与经济模块（TDD）

**Files:**
- Create: `public/js/state.js`, `public/js/economy.js`
- Test: `tests/economy.test.js`

**Interfaces:**
- Produces: `newGame(profile) → SaveState`；`load()/save(state)`；`settleFocus({minutes, violations, combo, completed, lengthMin}) → {inspiration, crystal, perfect, comboNext}`；`canAfford(state, cost) → boolean`；`applyCost(state, cost) → state`（cost 形如 `{inspiration:30, crystal:20}`，缺省键为 0）。
- SaveState 字段：`{name, gender, background, attrs:{智力,心态,人脉}, unspent, resources:{inspiration,crystal}, combo, pomos, beat, history:[{beat,text,choice}], endings:{}, xp, phase}`。

- [ ] **Step 1: 写失败测试（tests/economy.test.js）**

```js
import test from 'node:test'; import assert from 'node:assert/strict';
import { settleFocus, canAfford, applyCost } from '../public/js/economy.js';

test('完美番茄：满时长零切屏给 25 灵感 +20 结晶', () => {
  const r = settleFocus({ minutes: 25, violations: 0, combo: 0, completed: true, lengthMin: 25 });
  assert.equal(r.inspiration, 25); assert.equal(r.crystal, 20); assert.equal(r.perfect, true);
});
test('连击 3：乘数 1.3，封顶 1.5', () => {
  assert.equal(settleFocus({ minutes: 25, violations: 0, combo: 3, completed: true }).inspiration, 33); // 25*1.3=32.5→33
  assert.equal(settleFocus({ minutes: 25, violations: 0, combo: 9, completed: true }).inspiration, 38); // 25*1.5
});
test('两次切屏作废：30% 结算、无结晶、连击清零', () => {
  const r = settleFocus({ minutes: 20, violations: 2, combo: 4, completed: false });
  assert.equal(r.inspiration, 6); assert.equal(r.crystal, 0); assert.equal(r.comboNext, 0); assert.equal(r.perfect, false);
});
test('中途放弃：按分钟折算不惩罚，无结晶，连击清零', () => {
  const r = settleFocus({ minutes: 12, violations: 1, combo: 2, completed: false });
  assert.equal(r.inspiration, 12); assert.equal(r.crystal, 0); assert.equal(r.comboNext, 0);
});
test('canAfford/applyCost：灵感与结晶混合校验', () => {
  const s = { resources: { inspiration: 30, crystal: 10 } };
  assert.equal(canAfford(s, { inspiration: 30, crystal: 20 }), false);
  assert.equal(canAfford(s, { inspiration: 25 }), true);
  const s2 = applyCost(structuredClone(s), { inspiration: 25 });
  assert.deepEqual(s2.resources, { inspiration: 5, crystal: 10 });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npm test` → Expected: FAIL（模块为空导出）。

- [ ] **Step 3: 实现 economy.js / state.js**

```js
// economy.js
export function settleFocus({ minutes, violations, combo = 0, completed = false, lengthMin = 25 }) {
  const perfect = completed && violations === 0 && minutes >= lengthMin;
  const mult = Math.min(1.5, 1 + 0.1 * combo);
  const factor = violations >= 2 ? 0.3 : 1;
  return {
    inspiration: Math.round(minutes * mult * factor),
    crystal: perfect ? 20 : 0,
    perfect,
    comboNext: perfect || (completed && violations < 2) ? combo + 1 : 0,
  };
}
export function canAfford(s, cost = {}) {
  return (cost.inspiration || 0) <= s.resources.inspiration && (cost.crystal || 0) <= s.resources.crystal;
}
export function applyCost(s, cost = {}) {
  s.resources.inspiration -= cost.inspiration || 0; s.resources.crystal -= cost.crystal || 0; return s;
}
```

```js
// state.js
const KEY = 'zixishi.save.v1';
export const BACKGROUNDS = [
  { id: 'xuezha',  name: '学渣觉醒', bonus: { 心态: 1 } },
  { id: 'zhongbu', name: '中不溜秋', bonus: { 人脉: 1 } },
  { id: 'pianke',  name: '偏科天才', bonus: { 智力: 1 } },
];
export function newGame({ name, gender, backgroundId }) {
  const bg = BACKGROUNDS.find(b => b.id === backgroundId) || BACKGROUNDS[0];
  return { name, gender, background: bg.name,
    attrs: { 智力: 0, 心态: 0, 人脉: 0, ...bg.bonus }, unspent: 5,
    resources: { inspiration: 0, crystal: 0 }, combo: 0, pomos: 0,
    beat: 1, history: [], endings: {}, xp: 0, phase: 'create' };
}
export function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
export function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
```

- [ ] **Step 4: `npm test` 全绿**
- [ ] **Step 5: Commit** `git commit -m "feat: game state and focus economy"`

---

### Task 3: 番茄钟状态机与防作弊（TDD）

**Files:**
- Create: `public/js/timer.js`
- Test: `tests/timer.test.js`

**Interfaces:**
- Produces: `createPomodoro({lengthMin, onEvent, now}) → {start, blur, focusBack, abort, state()}`。事件流：`tick/每分钟`、`warn`(第 1 次切屏)、`voided`(第 2 次切屏)、`complete`(满时长)、`aborted`(主动放弃)。内部态 `{phase: 'idle'|'focus'|'done', startedAt, violations, elapsedMin}`。DOM 绑定（visibilitychange、计时 interval）由 screens.js 注入，timer.js 保持无 DOM。

- [ ] **Step 1: 失败测试（覆盖：正常完成 / 一次切屏警告 / 两次作废 / 放弃 / 暂停不在 MVP——紧急暂停整段砍掉，spec §8.2 砍单后仍保防作弊）**

```js
import test from 'node:test'; import assert from 'node:assert/strict';
import { createPomodoro } from '../public/js/timer.js';

function run(script, lengthMin = 25) {
  const events = [];
  const t = createPomodoro({ lengthMin, onEvent: e => events.push(e), now: () => clock });
  let clock = 0;
  for (const [cmd, min] of script) { clock += min * 60_000; t[cmd](); }
  return { events, s: t.state() };
}
test('正常完成', () => {
  const { events, s } = run([['tick', 25]]);
  assert.equal(events.at(-1).type, 'complete');
  assert.equal(s.violations, 0); assert.equal(s.elapsedMin, 25);
});
test('一次切屏警告，两次作废', () => {
  const { events } = run([['tick', 5], ['blur', 0], ['focusBack', 0], ['tick', 5], ['blur', 0], ['focusBack', 0]]);
  const types = events.map(e => e.type);
  assert.ok(types.includes('warn')); assert.ok(types.includes('voided'));
});
test('主动放弃按已过分钟结算', () => {
  const { events, s } = run([['tick', 10], ['abort', 0]]);
  assert.equal(events.at(-1).type, 'aborted'); assert.equal(s.elapsedMin, 10);
});
```

- [ ] **Step 2: 确认失败 → 实现 → 全绿**（实现要点：`blur` 仅在 `phase==='focus'` 计数；`voided` 后停表置 `phase:'done'`，`elapsedMin` 保留供 30% 结算；`complete` 由 tick 达 `lengthMin` 触发）
- [ ] **Step 3: Commit** `git commit -m "feat: pomodoro state machine with anti-cheat"`

---

### Task 4: 服务端与知乎 API 层

**Files:**
- Create: `server/zhihu.js`, `server/server.js`（补全静态服务与路由）, `.env.example`

**Interfaces:**
- Produces: `zhihu.getHotList()`（模块级 1h 缓存，返回 `{items:[{title,url,summary}]}`）；`zhihu.chatStream({messages, model})`（返回 fetch 的 Response，SSE 直接 pipe）；`POST /api/story` body `{history, profile, beat, hotlist?}` → SSE；`GET /api/hotlist` → JSON。`ZHIHU_MOCK=1` 时 `/api/story` 返回内置示例幕（同样走 SSE 帧格式）。
- Consumes: 环境变量 `ZHIHU_ACCESS_SECRET`（缺失时 `/api/story` 返回 503 + `{error:'NO_SECRET'}`，前端据此走兜底剧情）。

- [ ] **Step 1: zhihu.js**

```js
const BASE = 'https://developer.zhihu.com';
const SECRET = () => process.env.ZHIHU_ACCESS_SECRET;
let cache = { at: 0, items: [] };
export async function getHotList() {
  if (Date.now() - cache.at < 3600_000 && cache.items.length) return cache;
  const r = await fetch(`${BASE}/api/v1/content/hot_list`, { headers: { Authorization: `Bearer ${SECRET()}` } });
  if (!r.ok) throw new Error(`hotlist ${r.status}`);
  const j = await r.json();
  cache = { at: Date.now(), items: (j.Data?.Items || []).map(i => ({ title: i.Title, url: i.Url, summary: i.Summary })) };
  return cache;
}
export async function chatStream({ messages, model }) {
  return fetch(`${BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${SECRET()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: model || process.env.ZHIHU_MODEL || '快速回答', messages, stream: true }),
  });
}
```

- [ ] **Step 2: server.js（node:http，静态 MIME 表 + 两路由；story 直接 pipe 上游 SSE）**

```js
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { URL } from 'node:url';
import * as zhihu from './zhihu.js';
import { buildMessages, sceneFromChunk } from './prompt.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/hotlist') return json(res, await zhihu.getHotList().catch(e => ({ error: String(e.message) })));
  if (url.pathname === '/api/story' && req.method === 'POST') return story(req, res);
  serveStatic(url.pathname, res);
});
async function story(req, res) {
  const body = await readBody(req);
  if (process.env.ZHIHU_MOCK === '1') return mockStory(res);
  if (!process.env.ZHIHU_ACCESS_SECRET) return json(res, { error: 'NO_SECRET' }, 503);
  const messages = buildMessages(body);
  const upstream = await zhihu.chatStream({ messages }).catch(e => null);
  if (!upstream || !upstream.ok) return json(res, { error: 'UPSTREAM' }, 502);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  for await (const chunk of upstream.body) res.write(chunk);
  res.end();
}
// serveStatic: 映射到 public/，目录则 index.html，未命中 404；json(): 设头写 JSON。
server.listen(process.env.PORT || 8080);
```

- [ ] **Step 3: mock 模式（无 Secret 也能开发演示）**

`mockStory(res)`：以 SSE 帧间隔 30ms 逐段 `data: {"choices":[{"delta":{"content":"…"}}]}\n\n` 输出一段固定剧情 JSON 文本（内容复用 Task 5 的兜底幕 1），结尾 `data: [DONE]`。

- [ ] **Step 4: 验证**

```bash
ZHIHU_MOCK=1 npm run dev
curl -N -X POST localhost:8080/api/story -d '{"beat":1}'
# 预期：SSE 流式输出剧情 JSON；GET / → index.html 200
curl localhost:8080/api/hotlist   # 无 Secret 预期 {"error":"..."}，有 Secret 预期热榜 JSON
```

- [ ] **Step 5: Commit** `git commit -m "feat: node server with zhihu api proxy and mock mode"`

---

### Task 5: Prompt 引擎（TDD）

**Files:**
- Create: `server/prompt.js`
- Test: `tests/prompt.test.js`

**Interfaces:**
- Produces: `buildMessages(ctx) → [{role,content}...]`（ctx 即 `/api/story` body）；`sceneFromChunk(fullText) → Scene`，`Scene = {text, options:[{label, cost, attr_delta, success_rate}], upvote_arc, kanshan_comment}`；解析失败抛 `SceneParseError`。

- [ ] **Step 1: prompt.js 内容**

```js
export const SYSTEM_BIBLE = `你是知乎风格爽文引擎。规则：
1. 写第一人称知乎回答体剧情，350~450字，每幕一个爽点，结尾留钩子；
2. 世界观：主角重生回高三，目标是逆袭。正向价值观，努力有回报；
3. 禁止：色情暴力、真实人名、搬运真实用户内容；
4. 只输出 JSON：{"text":"...","options":[{"label":"...","cost":{"inspiration":0},"attr_delta":{"智力":0},"success_rate":0.8}],"upvote_arc":"3 → 128","kanshan_comment":"刘看山的一句吐槽≤20字"}，options 恰好 3 个，attr_delta 值限 -2~2。`;

export const BEATS = ['重生开局','首次月考逆袭','被质疑后打脸','热榜支线窗口','同桌友情线','竞赛大考','家变危机','至暗反转','高考决战','结局 branching'];

export function buildMessages(ctx) {
  const { profile, beat, history = [], hotlist } = ctx;
  const summary = history.slice(-6).map(h => `第${h.beat}幕选了「${h.choice}」`).join('；') || '（开局）';
  const attrs = Object.entries(profile?.attrs || {}).map(([k, v]) => `${k}${v}`).join('/');
  const beatGoal = BEATS[(beat - 1) % BEATS.length];
  return [
    { role: 'system', content: SYSTEM_BIBLE },
    { role: 'user', content:
      `主角：${profile?.name || '匿名'}（${profile?.background || '普通高三生'}），属性 ${attrs}。` +
      `当前第${beat}幕，节拍目标「${beatGoal}」。前情：${summary}。` +
      (hotlist ? `本幕穿插真实热榜话题：${hotlist.title}（${hotlist.summary || ''}），主角课间刷到并写下高赞回答。` : '') +
      `请输出本幕 JSON。` },
  ];
}

export class SceneParseError extends Error {}
export function sceneFromChunk(fullText) {
  const m = fullText.match(/\{[\s\S]*\}/); // 剥掉 ```json 围栏等杂质
  let scene;
  try { scene = JSON.parse(m[0]); } catch { throw new SceneParseError('bad json'); }
  if (!scene.text || !Array.isArray(scene.options) || scene.options.length < 2) throw new SceneParseError('bad shape');
  return scene;
}
```

- [ ] **Step 2: 测试（buildMessages 含热榜/不含热榜两分支；sceneFromChunk 对裸 JSON、围栏 JSON、缺字段三种输入的行为）**

```js
import test from 'node:test'; import assert from 'node:assert/strict';
import { buildMessages, sceneFromChunk } from '../server/prompt.js';
test('buildMessages 注入节拍与热榜', () => {
  const m = buildMessages({ profile: { name: '阿灿', background: '学渣觉醒', attrs: { 智力: 3 } }, beat: 4, history: [{ beat: 3, choice: '当场解题' }], hotlist: { title: '如何评价X' } });
  assert.ok(m[1].content.includes('热榜支线窗口') && m[1].content.includes('如何评价X'));
});
test('sceneFromChunk 剥围栏', () => {
  const s = sceneFromChunk('```json\n{"text":"t","options":[{"label":"a"},{"label":"b"},{"label":"c"}]}\n```');
  assert.equal(s.text, 't');
});
test('缺字段抛错', () => {
  assert.throws(() => sceneFromChunk('{"options":[]}'));
});
```

- [ ] **Step 3: 红→绿→Commit** `git commit -m "feat: story prompt engine with scene parser"`
- [ ] **Step 4: 真接口冒烟（Access Secret 到位后）**：`ZHIHU_ACCESS_SECRET=... npm run dev` + curl 打一幕，确认 model 字段取值（若 `快速回答` 不被接受，读 `.claude/skills/zhihu/references/http-api.md` 直答节的 model 枚举并改 `ZHIHU_MODEL`）

---

### Task 6: 界面一——捏人屏 + 专注屏

**Files:**
- Modify: `public/js/screens.js`, `public/js/main.js`, `public/css/style.css`
- Create: `public/assets/img/README.md`（成员 B 生图契约：`desk-morning.jpg / desk-noon.jpg / desk-night.jpg / cover.jpg / ending-1..5.jpg`，未到位时 UI 用 CSS 渐变占位）

**Interfaces:**
- Consumes: Task 2 `newGame/save`、Task 3 `createPomodoro`、`settleFocus`。
- Produces: `screens.renderCreate(onStart)`、`screens.renderFocus(state, onSettle)`；`main.js` 持有全局 `state` 并按 `state.phase` 切屏。

- [ ] **Step 1: 捏人屏**：姓名输入 + 性别三选（男/女/其他）+ 背景卡三选（`BACKGROUNDS`）+ 5 点属性分配（三属性 stepper，上限 5）→「开始自习」生成 newGame 并 `save`。
- [ ] **Step 2: 专注屏**：背景图（时段三选）+ 角色伏案 emoji/立绘 + 刘看山图（`kanshan-1..3.jpg` 每 5 分钟轮换）+ 大倒计时环 + 灵感金库数字每分钟 +1 的轻提示 + 「放弃本番茄」按钮（确认后 abort 结算）。`visibilitychange` 接 `blur/focusBack`：第 1 次弹刘看山举牌「专注哦！」toast，第 2 次作废结算并弹结果。
- [ ] **Step 3: 结算落账**：`settleFocus` 结果写入 `state.resources/combo/pomos`，`beat` 不变，进入 `phase:'break'`。
- [ ] **Step 4: 手工验证清单**（浏览器）：15 分钟模式跑通完成/切屏两次/主动放弃三条路径，数字与 Task 2 单测口径一致；刷新页面存档不丢。
- [ ] **Step 5: Commit** `git commit -m "feat: character creation and focus screen"`

---

### Task 7: 界面二——爽文阅读器 + 结局 + 分享卡

**Files:**
- Modify: `public/js/screens.js`, `public/js/story.js`, `public/js/main.js`, `public/css/style.css`
- Create: `public/js/share.js`

**Interfaces:**
- Consumes: `/api/story` SSE（Task 4）、`sceneFromChunk` 形状、Task 2 经济接口。
- Produces: `story.fetchScene(ctx) → Promise<Scene>`（内部：SSE 聚合 → `sceneFromChunk` → 12s 超时 / 503/502 / 解析失败 ⇒ 从 `data.js FALLBACK_SCENES` 按 `beat % 5` 取兜底，标记 `fallback:true`）；`screens.renderBreak(state, scene)`；`share.makeCard(state, ending) → dataURL`。

- [ ] **Step 1: data.js 兜底剧情**：`FALLBACK_SCENES` 为 5 段手写蒙太奇幕（时间流逝/日常奋斗向，不引用前情），字段与 Scene 一致；同文件放 `SENSITIVE_WORDS`（十余个基础词表）与 `cleanText(t)`（命中替换为兜底幕全文）。
- [ ] **Step 2: 阅读器渲染**：知乎问题卡（标题=当前节拍的问题化改写，如「重生回到高三第一天是什么体验？」）→ 回答卡（作者=角色名）→ 正文打字机式流式渲染（SSE chunk 直出）→ 完成后赞同数从 3 滚动到 `upvote_arc` 目标值（requestAnimationFrame 数字滚动 + `10w+` 格式化）→ 3 个选项卡（不可负担的置灰并标「✨×30」）→ 点选后 `applyCost`、`attrs += attr_delta`、`history.push`、`beat++`。
- [ ] **Step 3: 休息 5 分钟计时**：倒计时结束未读完→自动存档提示「下个番茄后继续」；提供「跳过休息连学」按钮：下一幕结算 ×1.2、`心态-1`（spec §2.4）。
- [ ] **Step 4: 结局屏 + 图鉴**：`beat > 10` 时按属性判定 5 结局（智心人综合分 + 心态≤0 强制 emo 结局；无高考志愿且知乎声望线达标触发隐藏结局「去写爽文成为大V」——判定：本局累计 upvote ≥ 10w）；`endings` 记录进存档；图鉴屏展示 5 格（未解锁打码）。
- [ ] **Step 5: 分享卡**：canvas 1080×1440，绘制封面渐变 + 角色名/结局/「本周专注 N 番」+ 刘看山图 + 体验链接文案 → 长按保存。
- [ ] **Step 6: 手工验证**：mock 模式完整跑一局（把番茄调成 1 分钟开发模式：`?dev=1` 时专注/休息长度改为 1 分钟）；断网 `/api/story` 验证兜底幕无感切换；结局判定与分享卡出图。
- [ ] **Step 7: Commit** `git commit -m "feat: story reader, endings, gallery and share card"`

---

### Task 8: 热榜支线集成

**Files:**
- Modify: `public/js/main.js`（break 进入时掷骰）、`server/server.js`（无需改，`hotlist` 字段已在 Task 5 支持）

**Interfaces:**
- Consumes: `GET /api/hotlist`。
- Produces: 触发规则（spec §3.2）：每幕 20% 概率，`beat===4` 保底；命中时阅读器顶部显示「🔥 真实热榜联动」徽标，问题卡副标题带真实热榜标题。

- [ ] **Step 1: 掷骰与拉取**：`mulberry32(state.seed + beat) < 0.2 || beat === 4`；命中→fetch 热榜→随机取一条传 `ctx.hotlist`；接口失败静默降级为普通幕（不弹错误，符合「接口失败有降级」的官方检查项）。
- [ ] **Step 2: 验证**：mock + 本地缓存 JSON 双路径；确认 4h 内多次请求只打一次上游（server 日志）。
- [ ] **Step 3: Commit** `git commit -m "feat: hotlist side-quest integration"`

---

### Task 9: 内容安全与打磨

**Files:**
- Modify: `public/js/story.js`（输出侧过滤）、`public/css/style.css`（移动端）、`public/index.html`（favicon: 用 kanshan-1.jpg 缩图直链）

- [ ] **Step 1: 双侧过滤**：服务端 `sceneFromChunk` 后过一遍 `cleanText`；前端渲染前再过一遍；命中→整幕换兜底。
- [ ] **Step 2: 移动端适配**：≤480px 单列、按钮 44px 触达、倒计时环自适应；`viewport` 已有。
- [ ] **Step 3: 空态与降级提示**：无 Secret/上游失败时界面顶部黄条「AI 剧情服务暂不可用，已切换离线剧情模式」（官方提交前检查第 7 条要求）。
- [ ] **Step 4: Commit** `git commit -m "feat: content safety, mobile polish, degraded-mode notice"`

---

### Task 10: 部署与提交材料

**Files:**
- Create: `DEPLOY.md`（部署记录与回滚）、`docs/产品说明计划书.md`

**Interfaces:** 无代码；产出公网 URL 与提交材料。

- [ ] **Step 1: 部署主路径——知乎 AiWorks**（我们是「前端+Node 无数据库写入」的官方支持形态）：读 `.claude/skills/zhihu/references/ai-works.md` 与 `ai-works-dependencies.md`，按其工程要求打包上传发布；失败则 **备路径 CloudBase 静态托管 + 两个云函数**（把 `server.js` 的两个路由拆为 `functions/story`、`functions/hotlist`）。
- [ ] **Step 2: 公网冒烟**：手机流量（非 WiFi 内网）打开链接跑通一局 1 分钟开发局；确认 SSE 在公网正常、刘看山图加载、存档写入。
- [ ] **Step 3: 产品说明计划书**（官方要求的六要素逐项覆盖）：创作思路与痛点 / 核心体验与使用步骤 / 技术方案 / 使用的知乎开放能力及作用 / 与社区生态契合度 / 实际价值。从策划案裁剪成 ≤1500 字 + 截图 4 张。
- [ ] **Step 4: 演示 GIF**：1 分钟开发局录屏 30~45s（OBS 或 Win+G），覆盖 捏人→专注→爽文→选项→结局→分享卡。
- [ ] **Step 5: 提交前对官方 9 条检查清单自查**（hackathon.md「提交前检查」），确认密钥未出现在任何前端响应/截图/日志。
- [ ] **Step 6: 提交**（用户在官方页面操作）：可运行链接 + 计划书 + GIF；**不晚于 12-07 09:00**。Commit + push（若开仓库则一并提交 GitHub/Gitee 链接作加分材料）。

---

## Self-Review（已执行）

1. **Spec 覆盖**：策划案 §2.2 专注数值（Task 2/6）、§2.3 防作弊（Task 3；紧急暂停按 §8.2 砍单后移除，弃连击不可弃防作弊）、§2.4 阅读窗口与跳休息惩罚（Task 7 Step 3）、§2.5 经济（Task 2）、§2.6 元进度（Task 7 Step 4 结局图鉴 + xp 字段；成就系统 spec 已列 MVP 外）、§3.1 节拍（Task 5 BEATS）、§3.2 热榜支线（Task 8）、§3.3 刘看山（Task 1/6/7 素材位）、§4 AI 架构与兜底（Task 4/5/7/9）、§6 素材契约（Task 6 README）、§9 提交材料（Task 10）——无缺口；捏脸/多剧本/OAuth/音效按 spec §8.2 明确不做。
2. **占位符扫描**：无 TBD/TODO；mock 剧情、兜底幕均指定了真实来源；CloudBase 备路径给出了具体拆分方式。
3. **类型一致性**：`settleFocus` 返回值在 Task 6 Step 3 消费一致；`Scene` 形状在 Task 5 定义、Task 7 `fetchScene`/`FALLBACK_SCENES` 复用同一形状；`buildMessages(ctx)` 的 ctx 即 `/api/story` body，Task 4 与 Task 5 对齐；`cost` 键名 `inspiration/crystal` 全链路一致。

## 风险与砍单（对齐 spec §10）

时间不足时按序砍：Task 8 热榜支线 → Task 7 Step 5 分享卡 → 移动端深度适配 → 图鉴屏。**Task 2/3/4/5/6/7 的核心链路不可砍。**
