import test from 'node:test';
import assert from 'node:assert/strict';
import { route, getHotlist } from '../server/router.js';
import { stripGatewayPrefix } from '../functions-src/index.js';

test('/api/dev：默认关闭，ALLOW_DEV_UI=1 时开启', async () => {
  const off = await route({ method: 'GET', pathname: '/api/dev' }, {});
  assert.equal(JSON.parse(off.body).allowed, false);
  const on = await route({ method: 'GET', pathname: '/api/dev' }, { ALLOW_DEV_UI: '1' });
  assert.equal(JSON.parse(on.body).allowed, true);
});

test('畸形百分号路径返回 400 而非抛错', async () => {
  const r = await route({ method: 'GET', pathname: '/%zz' });
  assert.equal(r.status, 400);
});

test('/api/story 非 mock 模式限流：按客户端分桶，超限 429', async () => {
  const env = { ZHIHU_MOCK: '0', STORY_RATE_PER_MIN: '2' };
  const post = client => route({ method: 'POST', pathname: '/api/story', bodyString: '{}', client }, env);
  assert.equal((await post('1.1.1.1')).sse, true);
  assert.equal((await post('1.1.1.1')).sse, true);
  assert.equal((await post('1.1.1.1')).status, 429);
  assert.equal((await post('2.2.2.2')).sse, true); // 其他客户端不受影响
});

test('/api/story mock 模式不限流', async () => {
  const env = { ZHIHU_MOCK: '1' };
  for (let i = 0; i < 12; i++) {
    const r = await route({ method: 'POST', pathname: '/api/story', bodyString: '{}', client: '3.3.3.3' }, env);
    assert.equal(r.sse, true);
  }
});

test('getHotlist：同 secret 只打一次上游；换 secret 重拉；空结果不进缓存', async () => {
  const orig = global.fetch;
  let calls = 0;
  global.fetch = async () => {
    calls++;
    return { ok: true, json: async () => ({ Data: { Items: [{ Title: '热榜标题', Url: 'https://example.com', Summary: 's' }] } }) };
  };
  try {
    const a = await getHotlist('secret-a');
    const b = await getHotlist('secret-a');
    assert.equal(calls, 1); // 命中缓存
    assert.equal(a.items.length, 1);
    assert.equal(b.items[0].title, '热榜标题');
    await getHotlist('secret-b'); // 换 secret 不吃旧缓存
    assert.equal(calls, 2);
  } finally { global.fetch = orig; }

  let failCalls = 0;
  global.fetch = async () => { failCalls++; return { ok: false }; };
  try {
    assert.deepEqual(await getHotlist('secret-c'), { items: [] });
    assert.deepEqual(await getHotlist('secret-c'), { items: [] });
    assert.equal(failCalls, 2); // 空结果未被缓存
  } finally { global.fetch = orig; }
});

test('stripGatewayPrefix：剥网关前缀，保留应用根与带点文件名', () => {
  assert.equal(stripGatewayPrefix('/web/api/story'), '/api/story');
  assert.equal(stripGatewayPrefix('/api/story'), '/api/story'); // 无前缀原样
  assert.equal(stripGatewayPrefix('/web/assets/icons/fire.svg'), '/assets/icons/fire.svg');
  assert.equal(stripGatewayPrefix('/assets/icons/fire.svg'), '/assets/icons/fire.svg');
  assert.equal(stripGatewayPrefix('/web'), '/');
  assert.equal(stripGatewayPrefix('/'), '/');
  assert.equal(stripGatewayPrefix('/index.html'), '/index.html'); // 带点文件名不误剥
});
