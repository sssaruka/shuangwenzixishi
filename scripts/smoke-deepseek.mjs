// DeepSeek 三段式管线冒烟测试：node scripts/smoke-deepseek.mjs
// 读仓库根 .env 的 DEEPSEEK_API_KEY，直连管线跑一章，只打印结构化信息（不打印正文全文）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  for (const line of fs.readFileSync(path.join(root, '.env'), 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
} catch { /* 无 .env 则用真实环境变量 */ }

const { runStoryPipeline, deepseekConfig } = await import('../worker/share.js');
const { SENSITIVE_WORDS } = await import('../public/js/data.js');

if (!process.env.DEEPSEEK_API_KEY) {
  console.error('[smoke] 缺 DEEPSEEK_API_KEY（.env 或环境变量）');
  process.exit(1);
}

const t0 = Date.now();
const stages = [];
let chars = 0;
try {
  const scene = await runStoryPipeline({
    ctx: {
      profile: { name: '冒烟测试', background: '学渣觉醒', attrs: { '智力': 1, '心态': 1, '人脉': 0 } },
      record: { pomos: 2, combo: 1, inspiration: 20 },
      beat: 1,
      history: [],
    },
    config: deepseekConfig(process.env),
    emitText: t => { chars += t.length; },
    words: SENSITIVE_WORDS,
    onStage: s => stages.push(`${s}@${((Date.now() - t0) / 1000).toFixed(1)}s`),
  });
  console.log('[smoke] 阶段:', stages.join(' → '));
  console.log('[smoke] 标题:', scene.title);
  console.log('[smoke] 正文字数:', scene.text.length, `（流式收到 ${chars} 字）`);
  console.log('[smoke] 选项:', scene.options.map(o => o.label.slice(0, 12)).join(' | '));
  console.log('[smoke] OK', `${((Date.now() - t0) / 1000).toFixed(1)}s`);
} catch (e) {
  console.error('[smoke] FAIL:', e.code || '', e.message || '', `（${((Date.now() - t0) / 1000).toFixed(1)}s，已到阶段: ${stages.join(' → ') || '无'}）`);
  process.exit(1);
}
