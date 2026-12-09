/**
 * dsh-yebian · Host 半边
 *
 * 只做三件事：own 自己的数据、吐自己的素材、调用户配置的 OpenAI 兼容接口。
 * 不注册任何 agent 工具、不注入提示词、不读 DSH 会话或记忆。
 */
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, statSync, createReadStream, writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import * as store from './lib/store.js';
import { callChat, testConnection } from './lib/llm.js';
import {
  buildSystem, buildChatHistory, buildScenePrompt, buildExtractPrompt,
  parseBeats, parseList,
} from './lib/prompts.js';

export const name = 'dsh-yebian';

let Schema = null;
try {
  const mod = await import('@deepseek-ai/schemastery');
  Schema = mod.default ?? mod;
} catch {
  Schema = null;
}

/**
 * 行配置：用于 Config.listConfigs / 设置页投影。
 * 插件自己的 LLM/房间配置仍在数据目录的 config.json（不在这里）。
 */
export const Config = Schema ? Schema.object({
  enabled: Schema.boolean().default(true).description('总开关；关闭后不挂载 /__yebian 路由'),
}) : undefined;

const HERE = dirname(fileURLToPath(import.meta.url));
const CSRF_TOKEN = randomBytes(24).toString('hex');
const MAX_JSON = 2 * 1024 * 1024;
const MAX_UPLOAD = 64 * 1024 * 1024;

const MIME = {
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4', '.flac': 'audio/flac', '.aac': 'audio/aac',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
};

const LOCAL_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

function send(res, obj, code) {
  res.statusCode = code || 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

function deny(res, msg, code) {
  send(res, { ok: false, error: String(msg || 'bad request') }, code || 400);
}

function safeEqual(a, b) {
  const A = Buffer.from(String(a || ''));
  const B = Buffer.from(String(b || ''));
  return A.length === B.length && A.length > 0 && timingSafeEqual(A, B);
}

function localOrigin(v) {
  if (!v || v === 'null') return false;
  try {
    const u = new URL(v);
    return LOCAL_HOSTNAMES.has(u.hostname.toLowerCase());
  } catch { return false; }
}

/** Host + 同源 + CSRF 三道闸；GET 只做前两道。返回 false 表示已经回过响应。 */
function guard(req, res) {
  const hostRaw = String(req.headers.host || '');
  // 没有 Host 的 HTTP/1.0 请求直接拒：Host 是防 DNS rebinding 的第一道。
  if (!hostRaw) { deny(res, 'no host', 403); return false; }
  const hostname = hostRaw.replace(/:\d+$/, '').toLowerCase();
  if (!LOCAL_HOSTNAMES.has(hostname)) {
    deny(res, 'bad host', 403);
    return false;
  }
  const sfs = String(req.headers['sec-fetch-site'] || '');
  const origin = req.headers.origin || req.headers.referer || '';
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (sfs && sfs !== 'same-origin' && sfs !== 'none') { deny(res, 'cross-site read refused', 403); return false; }
    if (!sfs && origin && !localOrigin(origin)) { deny(res, 'cross-origin read refused', 403); return false; }
    return true;
  }
  if (sfs) {
    if (sfs !== 'same-origin') { deny(res, 'cross-site write refused', 403); return false; }
  } else if (origin && !localOrigin(origin)) {
    deny(res, 'cross-origin write refused', 403);
    return false;
  }
  const token = String(req.headers['x-yebian-csrf'] || '');
  // 只有测试模式才允许 CSRF 旁路；发布版必须真 token。
  const bypass = process.env.DSH_YEBIAN_TEST === '1' ? String(process.env.DSH_YEBIAN_CSRF || '') : '';
  if (!safeEqual(token, CSRF_TOKEN) && !(bypass && safeEqual(token, bypass))) {
    deny(res, 'bad csrf token', 403);
    return false;
  }
  return true;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0);
    if (Number.isFinite(declared) && declared > (limit || MAX_JSON)) {
      const err = new Error('请求体太大');
      err.status = 413;
      reject(err);
      return;
    }
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > (limit || MAX_JSON)) {
        req.removeAllListeners('data');
        const err = new Error('请求体太大');
        err.status = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function readBinary(req, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0);
    if (Number.isFinite(declared) && declared > (limit || MAX_UPLOAD)) {
      const err = new Error('文件太大（上限 ' + Math.round((limit || MAX_UPLOAD) / 1024 / 1024) + 'MB）');
      err.status = 413;
      reject(err);
      return;
    }
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > (limit || MAX_UPLOAD)) {
        req.removeAllListeners('data');
        const err = new Error('文件太大（上限 ' + Math.round((limit || MAX_UPLOAD) / 1024 / 1024) + 'MB）');
        err.status = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function safeMsg(e) {
  const m = String(e && e.message !== undefined ? e.message : e);
  return m
    .replace(/[A-Za-z]:\\[^'"\n\r\u4e00-\u9fa5]*/g, '<path>')
    .replace(/\/(?:home|Users|var|tmp)\/[^\s'"\n\r]*/g, '<path>')
    .slice(0, 240);
}

function contentType(full) {
  return MIME[extname(full).toLowerCase()] || '';
}

/** 支持 Range 的只读文件出口（<video> 要靠它拖进度）。 */
function serveFile(req, res, full) {
  let st;
  try { st = statSync(full); } catch { return deny(res, 'not found', 404); }
  if (!st.isFile()) return deny(res, 'not a file', 404);
  const mime = contentType(full);
  if (!mime) return deny(res, 'unsupported type', 415);
  res.setHeader('Content-Type', mime);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (mime === 'image/svg+xml') res.setHeader('Content-Disposition', 'attachment');

  const range = String(req.headers.range || '');
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (m) {
    let start = m[1] ? Number(m[1]) : 0;
    let end = m[2] ? Number(m[2]) : st.size - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end)) { deny(res, 'bad range', 416); return; }
    if (start < 0) start = 0;
    if (end >= st.size) end = st.size - 1;
    if (start > end) {
      res.statusCode = 416;
      res.setHeader('Content-Range', 'bytes */' + st.size);
      res.end();
      return;
    }
    res.statusCode = 206;
    res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + st.size);
    res.setHeader('Content-Length', String(end - start + 1));
    if (req.method === 'HEAD') { res.end(); return; }
    createReadStream(full, { start, end }).on('error', () => { try { res.destroy(); } catch { /* ignore */ } }).pipe(res);
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Length', String(st.size));
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(full).on('error', () => { try { res.destroy(); } catch { /* ignore */ } }).pipe(res);
}

function extOf(name) {
  return (String(name || '').match(/\.[A-Za-z0-9]+$/) || [''])[0].toLowerCase();
}

function uniqueName(dir, base) {
  if (!existsSync(join(dir, base))) return base;
  const dot = base.lastIndexOf('.');
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const tail = dot > 0 ? base.slice(dot) : '';
  for (let i = 1; i < 1000; i++) {
    const cand = stem + '-' + i + tail;
    if (!existsSync(join(dir, cand))) return cand;
  }
  return stem + '-' + Date.now() + tail;
}

/** 落盘新文件：wx 原子创建；并发撞名（EEXIST）就换个名字重试，不覆盖。 */
function writeNewFile(dir, base, buf) {
  let name = uniqueName(dir, base);
  for (let i = 0; i < 6; i++) {
    try {
      writeFileSync(join(dir, name), buf, { flag: 'wx' });
      return name;
    } catch (e) {
      if (e && e.code === 'EEXIST') { name = uniqueName(dir, base); continue; }
      throw e;
    }
  }
  throw new Error('同名文件太多，重试后仍然冲突。');
}

function decodeHeader(v) {
  try { return decodeURIComponent(String(v || '')); } catch { return ''; }
}

export function apply(ctx, config) {
  const cfg = config || {};
  if (cfg.enabled === false) {
    try { console.log('[yebian] 行配置 enabled=false，本次不挂载'); } catch { /* ignore */ }
    return;
  }
  store.ensureDirs();
  const seeded = store.seedAssets(join(HERE, 'assets'));
  if (seeded && seeded.added && seeded.added.length) {
    try { console.log('[yebian] 已铺示例素材 ' + seeded.added.length + ' 件'); } catch { /* ignore */ }
  }
  // 默认人设 / 头像 / 表情：只在首次启动铺，删掉不会复活。
  const seededDefaults = store.seedDefaults(join(HERE, 'defaults'));
  if (seededDefaults && seededDefaults.added && seededDefaults.added.length) {
    try { console.log('[yebian] 已铺默认内容 ' + seededDefaults.added.length + ' 项'); } catch { /* ignore */ }
  }

  const busy = new Set();

  const mountRoutes = (server) => {
    const routes = [];
    const reg = (path, handler) => routes.push(server.register({ kind: 'exact', path, handler }));

    // ── 启动数据 ──
    reg('/__yebian/bootstrap', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') return deny(res, 'method not allowed', 405);
      const cfg = store.getConfig();
      return send(res, {
        ok: true,
        csrf: CSRF_TOKEN,
        llm: store.redactedLlm(),
        templates: cfg.templates,
        rooms: cfg.rooms,
        personas: store.listPersonas(),
        sessions: store.listSessions(),
        assets: store.listAssets(),
        avatars: store.listAvatars(),
        dir: store.displayDir(),
        warnings: store.warnings.slice(-20),
      });
    });

    reg('/__yebian/health', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') return deny(res, 'method not allowed', 405);
      return send(res, {
        ok: true,
        dir: store.displayDir(),
        warnings: store.warnings.slice(-50),
        counts: {
          personas: store.listPersonas().length,
          sessions: store.listSessions().length,
          assets: store.listAssets().length,
        },
      });
    });

    // ── 配置 ──
    reg('/__yebian/config', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'POST') return deny(res, 'method not allowed', 405);
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        if (body.llm) store.saveLlm(body.llm);
        if (body.templates) store.saveTemplates(body.templates);
        if (body.rooms) {
          if (body.rooms.room1) store.saveRoom('room1', body.rooms.room1);
          if (body.rooms.room2) store.saveRoom('room2', body.rooms.room2);
        }
        const cfg = store.getConfig();
        return send(res, { ok: true, llm: store.redactedLlm(), templates: cfg.templates, rooms: cfg.rooms });
      } catch (e) { return deny(res, safeMsg(e), e.status || 400); }
    });

    reg('/__yebian/llm/test', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'POST') return deny(res, 'method not allowed', 405);
      try {
        const cfg = store.getLlm();
        if (!cfg.apiKey) return deny(res, '还没有配置 API Key。', 400);
        const reply = await testConnection(cfg);
        return send(res, { ok: true, reply });
      } catch (e) { return deny(res, safeMsg(e), 502); }
    });

    // ── 人设 ──
    reg('/__yebian/personas', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') return deny(res, 'method not allowed', 405);
      return send(res, { ok: true, items: store.listPersonas() });
    });

    reg('/__yebian/persona', async (req, res) => {
      if (!guard(req, res)) return undefined;
      const url = new URL(req.url, 'http://127.0.0.1');
      if (req.method === 'GET' || req.method === 'HEAD') {
        const id = url.searchParams.get('id');
        if (id) {
          const p = store.getPersona(id);
          return p ? send(res, { ok: true, item: p }) : deny(res, 'not found', 404);
        }
        return send(res, { ok: true, items: store.listPersonas() });
      }
      if (req.method === 'DELETE') {
        const id = url.searchParams.get('id');
        if (!store.deletePersona(id)) return deny(res, 'not found', 404);
        return send(res, { ok: true });
      }
      if (req.method !== 'POST') return deny(res, 'method not allowed', 405);
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        return send(res, { ok: true, item: store.savePersona(body) });
      } catch (e) { return deny(res, safeMsg(e), e.status || 400); }
    });

    // ── 上传：头像 / 素材 / 表情 ──
    reg('/__yebian/upload', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'POST') return deny(res, 'method not allowed', 405);
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const p = String(url.searchParams.get('p') || 'asset');
        const raw = decodeHeader(req.headers['x-yebian-filename']);
        if (!raw) return deny(res, '缺少文件名', 400);
        const base = store.safeName(String(raw).split(/[\\/]/).pop());
        if (!base) return deny(res, '文件名不合规', 400);
        const ext = extOf(base);
        const imgOnly = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];
        const all = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.mp4', '.webm', '.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac'];
        const limit = p === 'asset' ? MAX_UPLOAD : 20 * 1024 * 1024;
        if (p === 'avatar' || p === 'sticker') {
          if (!imgOnly.includes(ext)) return deny(res, '这个位置只收图片（png/jpg/gif/webp）', 400);
        } else if (p === 'asset') {
          if (!all.includes(ext)) return deny(res, '不支持的素材类型', 400);
        } else {
          return deny(res, 'bad upload kind', 400);
        }
        const declared = Number(req.headers['content-length'] || 0);
        if (Number.isFinite(declared) && declared > limit) {
          return deny(res, '文件太大（上限 ' + Math.round(limit / 1024 / 1024) + 'MB）', 413);
        }
        const buf = await readBinary(req, limit);
        if (!buf.length) return deny(res, '空文件', 400);

        if (p === 'avatar') {
          mkdirSync(store.AVATAR_DIR, { recursive: true });
          const finalName = 'av-' + Date.now().toString(36) + '-' + randomBytes(3).toString('hex') + ext;
          writeFileSync(join(store.AVATAR_DIR, finalName), buf, { flag: 'wx' });
          return send(res, { ok: true, file: { name: finalName, kind: 'avatar' } });
        }

        if (p === 'sticker') {
          const pid = String(url.searchParams.get('pid') || '');
          if (!store.validId(pid) || !store.getPersona(pid)) return deny(res, '先选一个有效的人设', 400);
          // index.json 是插件自己的图库索引，不能被上传文件覆盖。
          if (base.toLowerCase() === 'index.json') return deny(res, '这个名字不能用，换一个文件名。', 400);
          const dir = join(store.STICKER_DIR, pid);
          mkdirSync(dir, { recursive: true });
          const finalName = writeNewFile(dir, base, buf);
          const label = decodeHeader(req.headers['x-yebian-label']) || finalName.replace(/\.[^.]+$/, '');
          store.addSticker(pid, { file: finalName, label, trigger: '' });
          return send(res, { ok: true, file: { name: finalName, kind: 'sticker', label } });
        }

        mkdirSync(store.ASSETS_DIR, { recursive: true });
        const finalName = writeNewFile(store.ASSETS_DIR, base, buf);
        return send(res, { ok: true, file: { name: finalName, kind: store.mediaKind(finalName) } });
      } catch (e) { return deny(res, safeMsg(e), e.status || 400); }
    });

    // ── 媒体出口 ──
    reg('/__yebian/media', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') return deny(res, 'method not allowed', 405);
      const url = new URL(req.url, 'http://127.0.0.1');
      const p = String(url.searchParams.get('p') || 'asset');
      const rawName = url.searchParams.get('name');
      const name = store.safeName(rawName);
      if (!name) return deny(res, 'bad name', 400);
      let full;
      if (p === 'asset') full = join(store.ASSETS_DIR, name);
      else if (p === 'avatar') full = join(store.AVATAR_DIR, name);
      else if (p === 'sticker') {
        const pid = String(url.searchParams.get('pid') || '');
        if (!store.validId(pid)) return deny(res, 'bad persona', 400);
        full = join(store.STICKER_DIR, pid, name);
      } else return deny(res, 'bad kind', 400);
      return serveFile(req, res, full);
    });

    reg('/__yebian/delete', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'DELETE' && req.method !== 'POST') return deny(res, 'method not allowed', 405);
      const url = new URL(req.url, 'http://127.0.0.1');
      const p = String(url.searchParams.get('p') || '');
      const name = store.safeName(url.searchParams.get('name'));
      const pid = String(url.searchParams.get('pid') || '');
      if (p === 'asset') {
        if (!store.deleteAsset(name)) return deny(res, 'not found', 404);
        return send(res, { ok: true });
      }
      if (p === 'avatar') {
        if (!name) return deny(res, 'bad name', 400);
        const f = join(store.AVATAR_DIR, name);
        if (!existsSync(f) || !statSync(f).isFile()) return deny(res, 'not found', 404);
        try { unlinkSync(f); } catch (e) { return deny(res, safeMsg(e), 400); }
        return send(res, { ok: true });
      }
      if (p === 'sticker') {
        if (!store.validId(pid)) return deny(res, 'bad persona', 400);
        if (String(name || '').toLowerCase() === 'index.json') return deny(res, '这个名字不能用。', 400);
        if (!store.deleteSticker(pid, name)) return deny(res, 'not found', 404);
        return send(res, { ok: true });
      }
      return deny(res, 'bad kind', 400);
    });

    // ── 追加一条用户端的节拍（发表情 / 写提示）──
    reg('/__yebian/event', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'POST') return deny(res, 'method not allowed', 405);
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        const sid = String(body.sessionId || '');
        if (!store.getSessionMeta(sid)) return deny(res, '会话不存在', 404);
        const e = body.event || {};
        const kind = e.kind === 'sticker' ? 'sticker' : (e.kind === 'note' ? 'note' : '');
        if (!kind) return deny(res, '只接受 sticker / note', 400);
        const sticker = kind === 'sticker' ? store.safeName(e.sticker) : '';
        if (kind === 'sticker' && !sticker) return deny(res, '表情文件名不合规', 400);
        const pid = String(e.personaId || '');
        if (kind === 'sticker' && pid && !store.validId(pid)) return deny(res, 'bad persona', 400);
        // 这个出口只给用户侧：不让「用户伪造角色台词」混进记录。
        if (e.role && e.role !== 'user') return deny(res, '事件路由只接受用户侧内容', 400);
        const added = store.appendEvents(sid, [{
          kind,
          role: 'user',
          personaId: pid || '',
          sticker: sticker || '',
          text: kind === 'note' ? String(e.text || '').slice(0, 2000) : '',
        }]);
        return send(res, { ok: true, events: added });
      } catch (e) { return deny(res, safeMsg(e), e.status || 400); }
    });

    // ── 会话 ──
    reg('/__yebian/sessions', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') return deny(res, 'method not allowed', 405);
      return send(res, { ok: true, items: store.listSessions() });
    });

    reg('/__yebian/session', async (req, res) => {
      if (!guard(req, res)) return undefined;
      const url = new URL(req.url, 'http://127.0.0.1');
      const id = url.searchParams.get('id');
      if (req.method === 'GET' || req.method === 'HEAD') {
        if (!id) return deny(res, 'id required', 400);
        const s = store.getSession(id);
        return s ? send(res, { ok: true, ...s }) : deny(res, 'not found', 404);
      }
      if (req.method === 'DELETE') {
        if (!store.deleteSession(id)) return deny(res, 'not found', 404);
        return send(res, { ok: true });
      }
      if (req.method === 'POST') {
        try {
          const body = JSON.parse((await readBody(req)) || '{}');
          return send(res, { ok: true, item: store.createSession(body) });
        } catch (e) { return deny(res, safeMsg(e), e.status || 400); }
      }
      if (req.method === 'PUT') {
        try {
          const body = JSON.parse((await readBody(req)) || '{}');
          const item = store.updateSession(id || body.id, body);
          return item ? send(res, { ok: true, item }) : deny(res, 'not found', 404);
        } catch (e) { return deny(res, safeMsg(e), e.status || 400); }
      }
      return deny(res, 'method not allowed', 405);
    });

    reg('/__yebian/session/export', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') return deny(res, 'method not allowed', 405);
      const url = new URL(req.url, 'http://127.0.0.1');
      const md = store.sessionToMarkdown(url.searchParams.get('id'));
      if (md == null) return deny(res, 'not found', 404);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="yebian.md"');
      res.setHeader('Cache-Control', 'no-store');
      res.end(md);
      return undefined;
    });

    // ── 模式一：一对一对话 ──
    reg('/__yebian/chat', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'POST') return deny(res, 'method not allowed', 405);
      let sid = '';
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        sid = String(body.sessionId || '');
        const text = String(body.text || '').trim().slice(0, 4000);
        if (!store.validId(sid)) return deny(res, 'bad session', 400);
        if (!text) return deny(res, '写点什么再发吧。', 400);
        const sess = store.getSession(sid);
        if (!sess) return deny(res, '会话不存在', 404);
        if (sess.meta.room !== 'room1') return deny(res, '这不是对谈房间的会话', 400);
        const cfg = store.getLlm();
        if (!cfg.apiKey) return deny(res, '还没配置接入：去「接入」页填 API Key。', 400);
        const pid = String(body.personaId || sess.meta.cast[0] || '');
        const persona = store.getPersona(pid);
        if (!persona) return deny(res, '这个会话还没有选定人设。', 400);
        if (busy.has(sid)) return deny(res, '上一句还在生成，等它说完。', 409);

        busy.add(sid);
        const history = buildChatHistory(store.readEvents(sid), cfg.contextMessages);
        history.push({ role: 'user', content: text });
        const sys = buildSystem(
          persona,
          store.memoryForPrompt(sid, pid, 40),
          store.stickerLabels(pid),
          store.getConfig().templates,
        );
        const reply = await callChat([{ role: 'system', content: sys }, ...history], cfg);
        const added = store.appendEvents(sid, [
          { kind: 'line', role: 'user', text },
          { kind: 'line', role: 'char', personaId: pid, text: reply },
        ]);
        return send(res, { ok: true, events: added, reply });
      } catch (e) {
        return deny(res, safeMsg(e), e.status || 502);
      } finally {
        if (sid) busy.delete(sid);
      }
    });

    // ── 模式二：剧场（一次生成 4–6 个节拍）──
    reg('/__yebian/scene', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'POST') return deny(res, 'method not allowed', 405);
      let sid = '';
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        sid = String(body.sessionId || '');
        if (!store.validId(sid)) return deny(res, 'bad session', 400);
        const sess = store.getSession(sid);
        if (!sess) return deny(res, '会话不存在', 404);
        if (sess.meta.room !== 'room2') return deny(res, '这不是剧场房间的会话', 400);
        const cfg = store.getLlm();
        if (!cfg.apiKey) return deny(res, '还没配置接入：去「接入」页填 API Key。', 400);
        const castIds = [];
        for (const id of (sess.meta.cast || [])) {
          if (typeof id === 'string' && !castIds.includes(id)) castIds.push(id);
        }
        const cast = castIds.map((id) => store.getPersona(id)).filter(Boolean);
        if (!cast.length) return deny(res, '先给这场戏选至少一个角色。', 400);
        if (busy.has(sid)) return deny(res, '这一段还在生成，等它演完。', 409);

        const instruction = String(body.instruction || '').trim().slice(0, 400);

        busy.add(sid);
        const events = store.readEvents(sid);
        // 提示只在这轮生成里参与，生成成功后才落盘；失败不留下半截指令。
        const promptEvents = instruction
          ? [...events, { kind: 'note', role: 'narrator', text: '（提示：' + instruction + '）' }]
          : events;
        const memByPersona = {};
        for (const p of cast) memByPersona[p.id] = store.memoryForPrompt(sid, p.id, 20);
        const sys = buildScenePrompt(cast, sess.meta.scene, promptEvents, memByPersona, store.getConfig().templates);
        const raw = await callChat(
          [{ role: 'system', content: sys }, { role: 'user', content: '继续。只输出 JSON 数组。' }],
          cfg,
          { maxTokens: Math.max(1200, Number(cfg.maxTokens) || 900) },
        );
        const { beats, warning } = parseBeats(raw, cast);
        const added = store.appendEvents(sid, [
          ...(instruction ? [{ kind: 'note', role: 'narrator', text: '（提示：' + instruction + '）' }] : []),
          ...beats,
        ]);
        return send(res, { ok: true, events: added, warning });
      } catch (e) {
        return deny(res, safeMsg(e), e.status || 502);
      } finally {
        if (sid) busy.delete(sid);
      }
    });

    // ── 记忆 ──
    reg('/__yebian/memory', async (req, res) => {
      if (!guard(req, res)) return undefined;
      const url = new URL(req.url, 'http://127.0.0.1');
      const sid = String(url.searchParams.get('session') || '');
      const pid = String(url.searchParams.get('persona') || '');
      if (!store.validId(sid) || !store.validId(pid)) return deny(res, 'bad ids', 400);
      if (req.method === 'GET' || req.method === 'HEAD') {
        return send(res, { ok: true, items: store.getMemory(sid, pid) });
      }
      if (req.method === 'DELETE') {
        const ok = store.deleteMemory(sid, pid, String(url.searchParams.get('id') || ''));
        return ok ? send(res, { ok: true }) : deny(res, 'not found', 404);
      }
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        if (req.method === 'POST') {
          return send(res, { ok: true, item: store.addMemory(sid, pid, { text: body.text, source: body.source }) });
        }
        if (req.method === 'PUT') {
          const hit = store.updateMemory(sid, pid, String(body.id || ''), body.text);
          return hit ? send(res, { ok: true, item: hit }) : deny(res, 'not found', 404);
        }
      } catch (e) { return deny(res, safeMsg(e), e.status || 400); }
      return deny(res, 'method not allowed', 405);
    });

    reg('/__yebian/memory/extract', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'POST') return deny(res, 'method not allowed', 405);
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        const sid = String(body.sessionId || '');
        const pid = String(body.personaId || '');
        const persona = store.getPersona(pid);
        if (!persona) return deny(res, 'bad persona', 400);
        const sess = store.getSession(sid);
        if (!sess) return deny(res, '会话不存在', 404);
        const cfg = store.getLlm();
        if (!cfg.apiKey) return deny(res, '还没配置接入。', 400);
        const names = new Map(store.listPersonas().map((p) => [p.id, p.name]));
        const transcript = sess.events
          .filter((e) => e.kind === 'line' || e.kind === 'narration')
          .map((e) => {
            if (e.kind === 'narration') return '旁白：' + e.text;
            return (e.role === 'user' ? '对方' : (names.get(e.personaId) || '她')) + '：' + e.text;
          })
          .join('\n')
          .slice(-8000);
        if (!transcript) return deny(res, '这个会话还没有对话。', 400);
        const prompt = buildExtractPrompt(persona, transcript, store.getConfig().templates);
        const raw = await callChat([{ role: 'user', content: prompt }], cfg, { temperature: 0.2, maxTokens: 600 });
        const { items, warning } = parseList(raw);
        const saved = items.map((t) => store.addMemory(sid, pid, { text: t, source: 'extract' }));
        return send(res, { ok: true, items: saved, warning });
      } catch (e) { return deny(res, safeMsg(e), e.status || 502); }
    });

    // ── 表情 ──
    reg('/__yebian/stickers', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') return deny(res, 'method not allowed', 405);
      const url = new URL(req.url, 'http://127.0.0.1');
      const pid = String(url.searchParams.get('persona') || '');
      if (!store.validId(pid)) return deny(res, 'bad persona', 400);
      return send(res, { ok: true, items: store.listStickers(pid) });
    });

    reg('/__yebian/sticker', async (req, res) => {
      if (!guard(req, res)) return undefined;
      if (req.method !== 'PUT' && req.method !== 'POST') return deny(res, 'method not allowed', 405);
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        const pid = String(body.persona || '');
        const file = store.safeName(body.file);
        if (!store.validId(pid) || !file) return deny(res, 'bad ids', 400);
        const hit = store.updateSticker(pid, file, body);
        return hit ? send(res, { ok: true, item: hit }) : deny(res, 'not found', 404);
      } catch (e) { return deny(res, safeMsg(e), e.status || 400); }
    });

    return routes;
  };

  const mountAt = (webCtx, server) => {
    const effect = typeof webCtx?.effect === 'function' ? webCtx.effect : ctx.effect;
    try {
      return effect(() => {
        const ds = mountRoutes(server);
        return () => {
          for (const d of ds) {
            try { if (typeof d === 'function') d(); } catch { /* ignore */ }
          }
        };
      }, 'yebian: 侧栏路由');
    } catch (e) {
      try { console.error('[yebian] 路由挂载失败：' + (e && e.message ? e.message : e)); } catch { /* ignore */ }
      throw e;
    }
  };

  const early = typeof ctx.get === 'function' ? ctx.get('webServer') : undefined;
  if (early && typeof early.register === 'function') {
    mountAt(ctx, early);
  } else if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (webCtx) => {
      const late = webCtx.get('webServer');
      if (!late || typeof late.register !== 'function') {
        try { console.warn('[yebian] 当前 DSH 没有可用的 webServer，侧栏页面无法加载。'); } catch { /* ignore */ }
        return undefined;
      }
      return mountAt(webCtx, late);
    });
  } else {
    try { console.warn('[yebian] 当前 DSH 版本缺少 webServer 注入能力。'); } catch { /* ignore */ }
  }
}

export { HERE };
