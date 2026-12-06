// UI 全流程驱动验证（dev 模式 1 分钟番茄）：捏人→专注→结算→阅读器→选项→结局→图鉴
// 用法：先启动 dev 服务器，再 node tests/ui-drive.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const OUT = 'docs/screenshots';
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 414, height: 896 } }); // 移动端尺寸
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));

const shot = async name => { await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false }); console.log('📸', name); };

// ---- 1. 捏人屏 ----
await page.goto(`${BASE}/?dev=1`);
await page.waitForSelector('#f-start', { timeout: 10000 });
await shot('01-create');

// 填表：名字 + 5 点智力
await page.fill('#f-name', '阿灿');
const plus = page.locator('.stepper').first().locator('.step-btn[data-d="1"]');
for (let i = 0; i < 5; i++) await plus.click();
await page.click('#f-start');

// ---- 2. 专注屏 ----
await page.waitForSelector('.focus-scene', { timeout: 5000 });
await shot('02-focus');
console.log('专注屏倒计时文本:', await page.locator('#t-remain').textContent());

// ---- 3. 测试跳过按钮 → 立刻结算 ----
await page.waitForSelector('#t-skip', { timeout: 5000 });
await page.click('#t-skip');
await page.waitForSelector('.settle-card', { timeout: 10_000 });
await shot('03-settle');
console.log('结算内容:', (await page.locator('.settle-card').innerText()).replace(/\n/g, ' | '));
await page.click('.settle-card .btn');

// ---- 4. 阅读器（mock 流式）----
await page.waitForSelector('#b-text', { timeout: 5000 });
await page.waitForSelector('.opt-card', { timeout: 150_000 }); // 真实生成+打字机放完需要 40-60s
await shot('04-reader');
console.log('正文长度:', (await page.locator('#b-text').textContent()).length,
  '| 赞同:', await page.locator('#b-up').textContent(),
  '| 选项数:', await page.locator('.opt-card').count());

// ---- 5. 点一个可负担且不降心态的选项（避免测试随机触发 emo 结局）→ 回到专注 ----
const safeIdx = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.opt-card:not([disabled])')];
  const safe = cards.findIndex(c => !c.textContent.includes('心态-') && !c.textContent.includes('心态−'));
  return safe >= 0 ? safe : 0;
});
await page.locator('.opt-card:not([disabled])').nth(safeIdx).click();
await page.waitForSelector('.focus-scene', { timeout: 5000 });
console.log('选项后回到专注屏 ✓ HUD:', await page.locator('#hud').textContent());

// ---- 6. 快进到结局（改存档）----
await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('zixishi.save.v1'));
  s.beat = 11; s.phase = 'ending'; s.pendingEndingId = 'hidden'; s.upvotes = 120000; s.pomos = 8;
  localStorage.setItem('zixishi.save.v1', JSON.stringify(s));
});
await page.reload();
await page.waitForSelector('.ending-card', { timeout: 5000 });
await shot('05-ending');
console.log('结局:', await page.locator('.ending-card h1').textContent());

// ---- 7. 图鉴 ----
await page.click('#e-gallery');
await page.waitForSelector('.gal-card', { timeout: 5000 });
await shot('06-gallery');
console.log('图鉴解锁数:', await page.locator('.gal-card:not(.locked)').count(), '/5');

await browser.close();
console.log('\n==== 结果 ====');
console.log('控制台错误:', errors.length ? errors : '无 ✓');
process.exit(errors.length ? 1 : 0);
