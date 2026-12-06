// 演示视频录制：真实 AI 引擎 + dev 模式(1分钟番茄) 全流程
// 用法：先启动真实引擎 dev 服务器（ZHIHU_MOCK=0），再 node tests/record-demo.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const OUT = 'docs/demo';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 414, height: 896 },
  recordVideo: { dir: OUT, size: { width: 414, height: 896 } },
});
const page = await context.newPage();

// 1. 捏人（放慢操作便于观看）
await page.goto(`${BASE}/?dev=1`);
await page.waitForSelector('#f-start');
await page.fill('#f-name', '阿灿');
await page.waitForTimeout(800);
const plus = page.locator('.stepper').first().locator('.step-btn[data-d="1"]');
for (let i = 0; i < 5; i++) { await plus.click(); await page.waitForTimeout(300); }
await page.click('#f-start');
await page.waitForTimeout(1200);

// 2. 专注（真实等待 1 分钟番茄走完，期间有倒计时与灵感累积）
await page.waitForSelector('.focus-scene');
await page.waitForTimeout(62_000);

// 3. 结算 → 休息：真实 AI 流式剧情
await page.waitForSelector('.settle-card', { timeout: 20_000 });
await page.click('.settle-card .btn');
await page.waitForSelector('#b-text');
await page.waitForSelector('.opt-card', { timeout: 90_000 }); // 真实生成 ~15s
await page.waitForTimeout(3500); // 打字机收尾 + 赞同动画

// 4. 选一个可负担选项 → 回专注
await page.locator('.opt-card:not([disabled])').first().click();
await page.waitForSelector('.focus-scene');
await page.waitForTimeout(1500);

// 5. 快进到结局 + 图鉴 + 分享卡
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('zixishi.save.v1'));
  s.beat = 11; s.phase = 'ending'; s.pendingEndingId = 'qingbei'; s.pomos = 12; s.upvotes = 86000;
  localStorage.setItem('zixishi.save.v1', JSON.stringify(s));
});
await page.reload();
await page.waitForSelector('.ending-card');
await page.waitForTimeout(2500);
await page.click('#e-gallery');
await page.waitForSelector('.gal-card');
await page.waitForTimeout(2000);

await context.close(); // 关闭后视频落盘
const files = fs.readdirSync(OUT).filter(f => f.endsWith('.webm'));
console.log('录制完成:', files.join(', '));
await browser.close();
