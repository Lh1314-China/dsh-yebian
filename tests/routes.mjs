/**
 * 路由冒烟：用假的 webServer 把 Host 半边拉起来，真调 handler。
 * 不启动 DSH、不联网、不碰真实数据目录。
 * 运行：node tests/routes.mjs
 */
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'yebian-routes-'));
process.env.DSH_YEBIAN_TEST = '1';
process.env.DSH_YEBIAN_DIR = join(root, 'data');
process.env.DSH_YEBIAN_CSRF = 'test-token';
const CSRF = 'test-token';

const handlers = new Map();
const fakeServer = {
  register({ path, handler }) {
    handlers.set(path, handler);
    return () => handlers.delete(path);
  },
};
const plugin = await import('../index.js');
plugin.apply({
  effect(fn) { return fn(); },
  get() { return undefined; },
  inject(_services, cb) {
    cb({ get: (n) => (n === 'webServer' ? fakeServer : undefined) });
  },
}, {});

function mkReq(method, url, body, extraHeaders) {
  const req = new PassThrough();
  req.method = method;
  req.url = url;
  req.headers = {
    host: '127.0.0.1:21254',
    'sec-fetch-site': method === 'GET' || method === 'HEAD' ? 'same-origin' : 'same-origin',
    ...(method === 'GET' || method === 'HEAD' ? {} : { 'x-yebian-csrf': CSRF }),
    ...(extraHeaders || {}),
  };
  if (body !== undefined) {
    req.headers['content-type'] = 'application/json';
    req.end(JSON.stringify(body));
  } else if (method !== 'GET' && method !== 'HEAD') {
    req.end();
  }
  return req;
}

function mkRes() {
  return {
    statusCode: 200,
    headers: {},
    chunks: [],
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
    end(c) { if (c) this.chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c))); this.ended = true; },
    destroy() { this.destroyed = true; },
  };
}

async function call(method, url, body, headers) {
  const path = url.split('?')[0];
  const handler = handlers.get(path);
  if (!handler) throw new Error('没有这个路由：' + path);
  const req = mkReq(method, url, body, headers);
  const res = mkRes();
  const p = handler(req, res);
  if (method !== 'GET' && method !== 'HEAD' && body === undefined) req.end();
  await p;
  const raw = Buffer.concat(res.chunks).toString('utf8');
  let json = null;
  try { json = JSON.parse(raw); } catch { /* not json */ }
  return { status: res.statusCode, headers: res.headers, json, raw };
}

/** 原始字节上传：模拟 <input type=file> 直传（不是 JSON）。 */
async function callRaw(url, buf, headers) {
  const path = url.split('?')[0];
  const handler = handlers.get(path);
  if (!handler) throw new Error('没有这个路由：' + path);
  const req = new PassThrough();
  req.method = 'POST';
  req.url = url;
  req.headers = {
    host: '127.0.0.1:21254',
    'sec-fetch-site': 'same-origin',
    'x-yebian-csrf': CSRF,
    'content-length': String(buf.length),
    ...(headers || {}),
  };
  const res = mkRes();
  const p = handler(req, res);
  req.end(buf);
  await p;
  const raw = Buffer.concat(res.chunks).toString('utf8');
  let json = null;
  try { json = JSON.parse(raw); } catch { /* not json */ }
  return { status: res.statusCode, json, raw };
}

let passed = 0;
function ok(name, fn) { fn(); passed += 1; console.log('  ok  ' + name); }

const boot = await call('GET', '/__yebian/bootstrap');
ok('bootstrap 下发 csrf 与目录', () => {
  assert.equal(boot.status, 200);
  assert.ok(boot.json.ok);
  assert.equal(boot.json.csrf.length, 48);
  assert.match(boot.json.dir, /yebian-routes-/);
});

const badHost = await call('GET', '/__yebian/bootstrap', undefined, { host: 'evil.example' });
ok('非本机 Host 拒绝', () => assert.equal(badHost.status, 403));

const noHost = await call('GET', '/__yebian/bootstrap', undefined, { host: '' });
ok('缺 Host 也拒绝（HTTP/1.0 绕过）', () => assert.equal(noHost.status, 403));

const badCsrf = await call('POST', '/__yebian/persona', { name: 'x', age: 20 }, { 'x-yebian-csrf': 'wrong' });
ok('CSRF 不对拒绝', () => assert.equal(badCsrf.status, 403));

const p17 = await call('POST', '/__yebian/persona', { name: '小满', age: 17 });
ok('17 岁被服务端拒绝', () => {
  assert.equal(p17.status, 400);
  assert.match(p17.json.error, /18/);
});

const p = await call('POST', '/__yebian/persona', { name: '林晚', age: 26, tagline: '夜班护士' });
ok('成人人设保存', () => {
  assert.equal(p.status, 200);
  assert.equal(p.json.item.name, '林晚');
});
const pid = p.json.item.id;

const s = await call('POST', '/__yebian/session', { room: 'room1', cast: [pid], title: '测试' });
ok('建会话', () => {
  assert.equal(s.status, 200);
  assert.equal(s.json.item.room, 'room1');
});
const sid = s.json.item.id;

const sess = await call('GET', '/__yebian/session?id=' + sid);
ok('读会话', () => assert.equal(sess.json.meta.id, sid));

const ev = await call('POST', '/__yebian/event', { sessionId: sid, event: { kind: 'sticker', role: 'user', sticker: 'a.png', personaId: pid } });
ok('追加表情节拍', () => {
  assert.equal(ev.status, 200);
  assert.equal(ev.json.events[0].kind, 'sticker');
});

const badEv = await call('POST', '/__yebian/event', { sessionId: sid, event: { kind: 'whatever' } });
ok('乱来的节拍类型拒绝', () => assert.equal(badEv.status, 400));

const fakeChar = await call('POST', '/__yebian/event', { sessionId: sid, event: { kind: 'note', role: 'char', text: '伪造台词' } });
ok('不许用户伪造角色侧内容', () => assert.equal(fakeChar.status, 400));

const m = await call('POST', '/__yebian/memory?session=' + sid + '&persona=' + pid, { text: '对方怕黑' });
ok('写记忆', () => assert.equal(m.status, 200));

const idxUpload = await callRaw(
  '/__yebian/upload?p=sticker&pid=' + pid,
  Buffer.from('not-an-image'),
  { 'x-yebian-filename': 'index.json' },
);
ok('表情上传不能覆盖 index.json', () => {
  assert.equal(idxUpload.status, 400);
  assert.match(idxUpload.json.error, /图片|名字不能用/);
});

const idxDelete = await call('DELETE', '/__yebian/delete?p=sticker&pid=' + pid + '&name=index.json');
ok('删除口也不能删 index.json', () => {
  assert.equal(idxDelete.status, 400);
  assert.match(idxDelete.json.error, /not found|名字不能用/);
});
const ml = await call('GET', '/__yebian/memory?session=' + sid + '&persona=' + pid);
ok('读记忆', () => {
  assert.equal(ml.json.items.length, 1);
  assert.equal(ml.json.items[0].text, '对方怕黑');
});

const chatNoKey = await call('POST', '/__yebian/chat', { sessionId: sid, text: '在吗' });
ok('没配 key 时明确报错（不是静默）', () => {
  assert.equal(chatNoKey.status, 400);
  assert.match(chatNoKey.json.error, /API Key/);
});

const sessions = await call('GET', '/__yebian/sessions');
ok('会话列表', () => assert.equal(sessions.json.items.length, 1));

const personas = await call('GET', '/__yebian/personas');
const health = await call('GET', '/__yebian/health');
ok('健康检查', () => {
  assert.equal(health.json.counts.personas, personas.json.items.length);
  assert.ok(health.json.counts.personas >= 1);
  assert.ok(Array.isArray(health.json.warnings));
});

const del = await call('DELETE', '/__yebian/session?id=' + sid);
ok('删会话连记忆一起删', () => {
  assert.equal(del.status, 200);
});

rmSync(root, { recursive: true, force: true });
console.log('全部通过：' + passed + ' 项');
