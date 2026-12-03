/**
 * 冒烟测试：store + prompts 的真实行为，不碰 DSH、不碰真实数据目录。
 * 运行：node tests/smoke.mjs
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'yebian-test-'));
process.env.DSH_YEBIAN_TEST = '1';
process.env.DSH_YEBIAN_DIR = join(root, 'data');

const store = await import('../lib/store.js');
const prompts = await import('../lib/prompts.js');

let passed = 0;
function ok(name, fn) {
  try { fn(); passed += 1; console.log('  ok  ' + name); }
  catch (e) { console.error('  FAIL ' + name + '：' + e.message); throw e; }
}

console.log('目录：' + store.DIR);
store.ensureDirs();

// 1. 人设年龄硬闸
ok('17 岁拒绝保存', () => {
  assert.throws(() => store.savePersona({ name: '小满', age: 17 }), /18/);
});
ok('缺年龄拒绝保存', () => {
  assert.throws(() => store.savePersona({ name: '无龄', age: '' }), /18/);
});
const alice = store.savePersona({
  name: '林晚', age: 26, gender: '女', tagline: '夜班护士',
  personality: '嘴硬心软', speechStyle: '短句，爱用反问', scope: 'both',
});
ok('26 岁保存成功', () => assert.equal(alice.age, 26));
ok('能按 id 读回', () => assert.equal(store.getPersona(alice.id).name, '林晚'));
ok('列表里有她', () => assert.equal(store.listPersonas().length, 1));

// 2. 会话
const sess = store.createSession({ room: 'room1', cast: [alice.id], title: '测试会话' });
store.appendEvents(sess.id, [
  { kind: 'line', role: 'user', text: '在吗' },
  { kind: 'line', role: 'char', personaId: alice.id, text: '……你猜' },
]);
ok('会话能读回两条', () => {
  const s = store.getSession(sess.id);
  assert.equal(s.events.length, 2);
  assert.equal(s.meta.messageCount, 2);
});
ok('导出 markdown 有名字', () => {
  const md = store.sessionToMarkdown(sess.id);
  assert.match(md, /林晚/);
  assert.match(md, /在吗/);
});

// 3. 记忆：会话 × 角色 分文件
store.addMemory(sess.id, alice.id, { text: '对方怕黑', source: 'manual' });
ok('记忆写进本会话本角色', () => assert.equal(store.getMemory(sess.id, alice.id).length, 1));
ok('换个会话读不到', () => assert.equal(store.getMemory('sess_other', alice.id).length, 0));
ok('删除记忆', () => {
  const it = store.getMemory(sess.id, alice.id)[0];
  assert.equal(store.deleteMemory(sess.id, alice.id, it.id), true);
  assert.equal(store.getMemory(sess.id, alice.id).length, 0);
});

// 4. 配置 / key
store.saveLlm({ baseURL: 'https://example.test/v1', model: 'm1', apiKey: 'sk-secret-value' });
ok('redacted 不带明文 key', () => {
  const r = store.redactedLlm();
  assert.equal(r.apiKey, '');
  assert.equal(r.hasKey, true);
});
ok('空 key 不误清已有 key', () => {
  store.saveLlm({ apiKey: '', model: 'm2' });
  assert.equal(store.getLlm().apiKey, 'sk-secret-value');
  assert.equal(store.getConfig().llm.model, 'm2');
});
ok('clearKey 才清', () => {
  store.saveLlm({ clearKey: true });
  assert.equal(store.getLlm().apiKey, '');
});

// 5. 提示词
ok('系统提示词填了名字、没有残留占位', () => {
  const sys = prompts.buildSystem(alice, ['对方怕黑'], ['害羞'], {});
  assert.match(sys, /林晚/);
  assert.match(sys, /对方怕黑/);
  assert.doesNotMatch(sys, /\{name\}/);
});
ok('底线不读模板、始终追加', () => {
  const sys = prompts.buildSystem(alice, [], [], { system: '只有这一行' });
  assert.match(sys, /不可覆盖的底线/);
  assert.match(sys, /虚构成年人/);
});
ok('剧场提示词也带底线', () => {
  const s = prompts.buildScenePrompt([alice], '便利店', [], {}, {});
  assert.match(s, /不可覆盖的底线/);
});
ok('合法 JSON 节拍解析', () => {
  const r = prompts.parseBeats('[{"type":"narration","text":"灯灭了。"},{"type":"line","speaker":"林晚","text":"别动。"}]', [alice]);
  assert.equal(r.beats.length, 2);
  assert.equal(r.beats[1].personaId, alice.id);
  assert.equal(r.warning, '');
});
ok('坏 JSON 降级为旁白且留下 warning', () => {
  const r = prompts.parseBeats('她笑了一下。', [alice]);
  assert.equal(r.beats.length, 1);
  assert.equal(r.beats[0].kind, 'narration');
  assert.match(r.warning, /JSON/);
});

// 6. 数据只在测试目录
ok('数据只落在自己的目录', () => {
  const cfg = readFileSync(join(store.DIR, 'config.json'), 'utf8');
  assert.ok(cfg.length > 0);
  assert.ok(existsSync(join(store.DIR, 'personas', alice.id + '.json')));
});

// 7. 默认内容播种：只铺一次，删掉不复活，不碰会话/记忆
ok('默认人设/头像/表情只铺一次', () => {
  const def = join(root, 'defaults');
  mkdirSync(join(def, 'personas'), { recursive: true });
  mkdirSync(join(def, 'avatars'), { recursive: true });
  mkdirSync(join(def, 'stickers', 'per_default'), { recursive: true });
  writeFileSync(join(def, 'personas', 'per_default.json'), JSON.stringify({ id: 'per_default', name: '默认角色', age: 30 }));
  writeFileSync(join(def, 'avatars', 'av-default.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  writeFileSync(join(def, 'stickers', 'per_default', 'index.json'), JSON.stringify({ items: [] }));
  writeFileSync(join(def, 'stickers', 'per_default', 's1.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));

  const first = store.seedDefaults(def);
  assert.equal(first.added.length, 3);
  assert.ok(existsSync(join(store.DIR, 'personas', 'per_default.json')));
  assert.ok(existsSync(join(store.DIR, 'avatars', 'av-default.png')));
  assert.ok(existsSync(join(store.DIR, 'stickers', 'per_default', 's1.png')));

  const second = store.seedDefaults(def);
  assert.equal(second.added.length, 0);

  rmSync(join(store.DIR, 'personas', 'per_default.json'));
  const third = store.seedDefaults(def);
  assert.equal(third.added.length, 0);
  assert.equal(existsSync(join(store.DIR, 'personas', 'per_default.json')), false);
});

// 8. 客户端写请求必须带插件前缀（否则 POST 会打到 DSH 根路由，回 405）
ok('client 写请求带 /__yebian 前缀', () => {
  const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  assert.match(src, /const full = API \+ url;/);
  assert.match(src, /fetch\(full,/);
});

rmSync(root, { recursive: true, force: true });
console.log('全部通过：' + passed + ' 项');
