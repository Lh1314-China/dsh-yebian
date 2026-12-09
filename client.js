/**
 * dsh-yebian · Client 半边
 *
 * 挂载：sidebar.panellist（左侧栏图标）+ main（主页面）
 * 约定：这个文件不是 ESM，走 window.__ModuleLoader__.load({ id, factory })
 */
window.__ModuleLoader__.load({
  id: 'dsh-yebian',
  factory: (require) => {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } = React;
    const useIsoLayoutEffect = useLayoutEffect || useEffect;

    const ID = 'yebian';
    const API = '/__yebian';
    let CSRF = '';

    // ── 基础 ────────────────────────────────────────────────────────
    const jget = async (url) => {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        const data = await res.json().catch(() => ({ ok: false, error: 'HTTP ' + res.status }));
        if (!res.ok && !data.error) data.error = 'HTTP ' + res.status;
        return data;
      } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e) }; }
    };

    const api = async (method, url, body) => {
      const full = API + url;
      try {
        const headers = {};
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        if (CSRF) headers['x-yebian-csrf'] = CSRF;
        const res = await fetch(full, {
          method, headers, cache: 'no-store',
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const data = await res.json().catch(() => ({ ok: false, error: 'HTTP ' + res.status + ' · ' + method + ' ' + full }));
        if (!res.ok && !data.error) data.error = 'HTTP ' + res.status + ' · ' + method + ' ' + full;
        return data;
      } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e) + ' · ' + method + ' ' + full }; }
    };

    const uploadImage = async (kind, file, pid, label) => {
      try {
        const headers = { 'x-yebian-csrf': CSRF, 'x-yebian-filename': encodeURIComponent(file.name) };
        if (label) headers['x-yebian-label'] = encodeURIComponent(label);
        const q = '/upload?p=' + kind + (pid ? '&pid=' + encodeURIComponent(pid) : '');
        const res = await fetch(API + q, { method: 'POST', headers, body: file });
        return await res.json().catch(() => ({ ok: false, error: 'HTTP ' + res.status }));
      } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e) }; }
    };

    const assetUrl = (p, name, pid) => API + '/media?p=' + p + '&name=' + encodeURIComponent(name) + (pid ? '&pid=' + encodeURIComponent(pid) : '');

    // 全插件统一「夜色玻璃」调：星空底 + 半透明面板 + 浅色字。
    // 不再跟随宿主明暗主题，这样每个页签看起来都是同一间夜里的屋子。
    const T = {
      bg: '#0b1020',
      l1: 'rgba(13,18,32,0.58)',
      l2: 'rgba(255,255,255,0.07)',
      overlay: 'rgba(5,8,16,0.55)',
      b1: 'rgba(255,255,255,0.12)',
      b2: 'rgba(255,255,255,0.18)',
      text: '#eef2ff',
      muted: 'rgba(232,238,255,0.62)',
      brand: '#5b7cfa',
      danger: '#ff7b7b',
      idle: 'rgba(232,238,255,0.45)',
    };

    const input = {
      width: '100%', boxSizing: 'border-box', background: T.l2, color: T.text,
      border: '1px solid ' + T.b1, borderRadius: 8, padding: '8px 10px',
      fontSize: 13, outline: 'none', fontFamily: 'inherit', colorScheme: 'dark',
    };
    const btn = (primary) => ({
      border: '1px solid ' + (primary ? T.brand : T.b1),
      background: primary ? T.brand : 'rgba(255,255,255,0.08)',
      color: primary ? '#fff' : T.text,
      borderRadius: 8, padding: '7px 14px', fontSize: 13, cursor: 'pointer',
      fontFamily: 'inherit', whiteSpace: 'nowrap',
    });
    const card = {
      background: T.l1, border: '1px solid ' + T.b1, borderRadius: 12, padding: 14,
      color: T.text,
      backdropFilter: 'blur(9px) saturate(1.08)',
      WebkitBackdropFilter: 'blur(9px) saturate(1.08)',
      boxShadow: '0 16px 44px rgba(0,0,0,0.28), 0 0 0 1px rgba(255,255,255,0.03) inset',
    };
    const label = { fontSize: 12, color: T.muted, marginBottom: 4, display: 'block' };
    const row = { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' };

    const fmtTime = (t) => {
      if (!t) return '';
      const d = new Date(t);
      const now = new Date();
      const same = d.toDateString() === now.toDateString();
      return same
        ? d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) + ' ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    };
    const fmtBytes = (n) => {
      if (!n) return '';
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
      return (n / 1024 / 1024).toFixed(1) + ' MB';
    };
    const byId = (list) => {
      const m = new Map();
      for (const x of list || []) m.set(x.id, x);
      return m;
    };

    const ICON_DATA = 'data:image/jpeg;base64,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';

    function Icon({ size = 22 } = {}) {
      return h('img', {
        src: ICON_DATA,
        width: size, height: size,
        alt: '', 'aria-hidden': 'true',
        style: {
          width: size, height: size, objectFit: 'cover',
          borderRadius: Math.max(4, Math.round(size * 0.22)),
          display: 'block',
        },
      });
    }

    function Btn({ children, onClick, primary, small, disabled, title, style }) {
      return h('button', {
        type: 'button', title, disabled, onClick,
        style: { ...btn(primary), ...(small ? { padding: '4px 10px', fontSize: 12 } : {}), ...(disabled ? { opacity: 0.5, cursor: 'default' } : {}), ...(style || {}) },
      }, children);
    }

    function Field({ label: lab, children, hint }) {
      return h('div', { style: { marginBottom: 10 } },
        h('div', { style: label }, lab),
        children,
        hint ? h('div', { style: { fontSize: 11, color: T.muted, marginTop: 4, lineHeight: 1.5 } }, hint) : null);
    }

    function Avatar({ persona, size }) {
      const s = size || 36;
      const src = persona && persona.avatar ? assetUrl('avatar', persona.avatar) : '';
      return h('div', {
        style: {
          width: s, height: s, borderRadius: '50%', overflow: 'hidden',
          background: T.l2, border: '1px solid ' + T.b1, flex: '0 0 auto',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: Math.round(s * 0.4), color: T.muted, userSelect: 'none',
        },
      }, src
        ? h('img', { src, alt: '', style: { width: '100%', height: '100%', objectFit: 'cover' } })
        : (persona ? String(persona.name || '？').slice(0, 1) : '？'));
    }

    function Empty({ title, hint, action, light }) {
      const titleColor = light ? '#f1f4ff' : T.text;
      const hintColor = light ? 'rgba(232,238,255,0.62)' : T.muted;
      return h('div', { style: { padding: '40px 20px', textAlign: 'center', color: hintColor } },
        h('div', { style: { fontSize: 15, color: titleColor, marginBottom: 6, textShadow: '0 1px 10px rgba(0,0,0,0.55)' } }, title || '这里还是空的'),
        hint ? h('div', { style: { fontSize: 12, lineHeight: 1.7, marginBottom: 12, textShadow: '0 1px 8px rgba(0,0,0,0.5)' } }, hint) : null,
        action || null);
    }

    // 把 [[表情:标签]] 换成图；没有对应图就安静去掉标记。
    function renderRich(text, stickers, pid) {
      const src = String(text || '');
      const parts = src.split(/(\[\[表情:[^\]]{1,24}\]\])/g);
      return parts.map((p, i) => {
        const m = /^\[\[表情:(.+)\]\]$/.exec(p);
        if (!m) return p;
        const hit = (stickers || []).find((x) => x.label === m[1]);
        if (!hit) return '';
        return h('img', {
          key: 'st' + i, src: assetUrl('sticker', hit.file, pid), alt: m[1],
          style: { width: 108, maxWidth: '60%', borderRadius: 10, display: 'block', margin: '6px 0' },
        });
      });
    }

    // ── 背景 / 音乐 ────────────────────────────────────────────────
    function Wallpaper({ assets, name, full }) {
      const hit = (assets || []).find((a) => a.name === name);
      if (!hit) return null;
      const op = full ? 0.88 : 0.55;
      if (hit.kind === 'video') {
        return h('video', {
          key: hit.name,
          src: assetUrl('asset', hit.name), autoPlay: true, muted: true, loop: true, playsInline: true,
          style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: op, pointerEvents: 'none' },
        });
      }
      // 用 <img> 而不是 CSS 背景：gif / 动态 webp 一样会动。
      return h('img', {
        key: hit.name,
        src: assetUrl('asset', hit.name), alt: '',
        style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: op, pointerEvents: 'none' },
      });
    }

    function defaultWall(assets) {
      // 没选壁纸时给一张「星空/场景」的默认底：两个房间都优先用循环视频，和 soma 的观感一致。
      const prefer = 'loop-02.mp4';
      const hit = (assets || []).find((a) => a.name === prefer)
        || (assets || []).find((a) => a.name === 'art-01.jpg')
        || (assets || []).find((a) => a.kind === 'image')
        || (assets || []).find((a) => a.kind === 'video');
      return hit ? hit.name : '';
    }

    function useBgm() {
      const audioRef = useRef(null);
      const [state, setState] = useState({ name: '', playing: false, volume: 0.5 });
      const ensure = () => {
        if (!audioRef.current) {
          let a = window.__YEBIAN_AUDIO__;
          if (!a) { a = new Audio(); a.loop = true; window.__YEBIAN_AUDIO__ = a; }
          audioRef.current = a;
        }
        return audioRef.current;
      };
      const play = useCallback((name) => {
        if (!name) return;
        const a = ensure();
        a.volume = state.volume;
        const src = assetUrl('asset', name);
        if (a.getAttribute('src') !== src) { try { a.pause(); a.src = src; a.load(); } catch { /* ignore */ } }
        const p = a.play();
        if (p && p.then) {
          p.then(() => setState((s) => ({ ...s, name, playing: true })))
            .catch(() => setState((s) => ({ ...s, name, playing: false })));
        } else setState((s) => ({ ...s, name, playing: true }));
      }, [state.volume]);
      const stop = useCallback(() => {
        try { ensure().pause(); } catch { /* ignore */ }
        setState((s) => ({ ...s, playing: false }));
      }, []);
      const setVolume = useCallback((v) => {
        const vol = Math.min(1, Math.max(0, Number(v) || 0));
        try { ensure().volume = vol; } catch { /* ignore */ }
        setState((s) => ({ ...s, volume: vol }));
      }, []);
      return { state, play, stop, setVolume };
    }

    // ── Shell ──────────────────────────────────────────────────────
    // 沉浸暗色：夜笺面板可见期间覆盖 DSH 主题 token，切走/卸载立刻还原。
    // 不能只依赖 unmount：DSH 可能 keep-alive 隐藏面板，所以额外做可见性巡检，
    // 并用单例 style 避免双面板重复注入。
    const DARK_CSS = [
      'html,body{',
      'background:radial-gradient(ellipse 90% 70% at 28% 12%, #17223d 0%, #10182b 44%, #080b14 100%) !important;',
      'background-attachment:fixed !important;',
      'color-scheme:dark !important;}',
      // 不再猜 DSH 的嵌套层数：挂载时给 <html> 加类，只让 #root 透明
      'html.yebian-immersive #root{background-color:transparent !important;}',
      ':root,body{',
      '--dsw-alias-bg-base:#080b14 !important;',
      '--dsw-alias-bg-layer-1:rgba(15,22,40,0.74) !important;',
      '--dsw-alias-bg-layer-2:rgba(21,29,51,0.80) !important;',
      '--dsw-alias-bg-overlay:#151d33 !important;',
      '--dsw-alias-border-l1:rgba(150,180,255,0.14) !important;',
      '--dsw-alias-border-l2:rgba(150,180,255,0.22) !important;',
      '--dsw-alias-brand-primary:#6b9bff !important;',
      '--dsw-alias-label-primary:#e8ecf6 !important;',
      '--dsw-alias-label-secondary:rgba(232,236,246,0.72) !important;',
      '--dsw-alias-state-idle-primary:rgba(232,236,246,0.45) !important;',
      '--dsw-specific-sidebar-fill:rgba(12,18,34,0.66) !important;',
      '}',
      // DSH 的「新会话」按钮硬编码白底，不跟 token；只压这一个，不动夜笺自己的按钮。
      // 中英文 aria-label 都兜一下，DSH 切语言时不至于漏。
      '#root button[aria-label="新建会话"], #root [role="button"][aria-label="新建会话"], #root button[aria-label="New chat"], #root [role="button"][aria-label="New chat"], #root button[aria-label="New session"], #root [role="button"][aria-label="New session"]{',
      'background-color:rgba(24,33,58,0.92) !important;',
      'color:#e8ecf6 !important;',
      'border-color:rgba(150,180,255,0.16) !important;',
      '}',
    ].join('');

    function applyYebianDark() {
      try {
        document.documentElement.classList.add('yebian-immersive')
        let el = document.querySelector('style[data-yebian-immersive]');
        if (!el) {
          el = document.createElement('style');
          el.setAttribute('data-yebian-immersive', '');
          document.head.appendChild(el);
        }
        // 文本没变就别重写：给 <style> 赋同样内容也会触发一次 CSSOM 重解析
        if (el.textContent !== DARK_CSS) el.textContent = DARK_CSS;
      } catch { /* 注入失败不致命，页面照常可用 */ }
    }

    function removeYebianDark() {
      try {
        document.documentElement.classList.remove('yebian-immersive');
        document.querySelectorAll('style[data-yebian-immersive]').forEach((el) => el.remove());
      } catch { /* ignore */ }
    }

    function visibleYebianRoots() {
      try {
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        return [...document.querySelectorAll('#yebian-root')].filter((el) => {
          if (!el.isConnected) return false;
          // 优先用原生 checkVisibility：它会算祖先 overflow 裁剪、opacity、content-visibility，
          // 比 getComputedStyle + rect 的自拼判断准。老浏览器不支持时再退回下面那套。
          if (typeof el.checkVisibility === 'function') {
            try {
              if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
            } catch { /* 老浏览器不认参数，退回 rect */ }
          } else {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false;
          }
          const r = el.getBoundingClientRect();
          // 被挪到屏外、或尺寸被压成 0 的面板，getClientRects 仍可能非空；按视口交集再筛一次。
          return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
        });
      } catch { return []; }
    }

    // 暗色只跟「夜笺 Shell 还挂着几个」走。
    // 上一版在 unmount 清理里补了一次 setTimeout 复查：React 还宿主退出帧时
    // #yebian-root 仍在文档里，那一拍又把 style 补了回去 → 整页永远停暗。
    let yebianMounts = 0;
    let yebianMountedAt = 0;
    let yebianInvisibleTicks = 0;
    let yebianSeenRoot = false;
    let prewarmTimer = 0;

    // 点侧栏图标时先上色，别等面板 mount 后的第一帧；2 秒内没进夜笺就自动撤回。
    function prewarmYebianDark() {
      applyYebianDark();
      clearTimeout(prewarmTimer);
      prewarmTimer = setTimeout(() => {
        if (yebianMounts === 0) removeYebianDark();
      }, 2000);
      if (typeof window !== 'undefined') window.__yebianPrewarmTimer = prewarmTimer;
    }

    function useYebianDark() {
      useIsoLayoutEffect(() => {
        yebianMounts += 1;
        yebianMountedAt = Date.now();
        yebianInvisibleTicks = 0;
        clearTimeout(prewarmTimer);
        applyYebianDark();
        return () => {
          yebianMounts = Math.max(0, yebianMounts - 1);
          // 归零就撤，绝不复查（复查会把样式补回来）；还有别的面板时它自己的 effect 再加。
          if (yebianMounts === 0) {
            yebianSeenRoot = false;
            removeYebianDark();
          }
        };
      }, []);
    }

    // 兜底双向对账（DSH 若把面板 keep-alive 藏起来、mounts 不归零）：
    // 可见 → 补色；连续 2 拍不可见 → 撤；还没见过 root 时最多等 8 秒
    //（bootstrap 慢的时候 root 还没渲染，不能按固定 1.5 秒就撤，否则会闪一下白）。
    // 定时器挂在 window 上：插件热重载时先把上一份清掉，不叠加。
    if (typeof window !== 'undefined') {
      if (window.__yebianDarkTimer) {
        try { clearInterval(window.__yebianDarkTimer); } catch { /* ignore */ }
      }
      const timer = setInterval(() => {
        try {
          if (yebianMounts === 0) {
            yebianInvisibleTicks = 0;
            yebianSeenRoot = false;
            return;
          }
          if (visibleYebianRoots().length > 0) {
            yebianSeenRoot = true;
            yebianInvisibleTicks = 0;
            applyYebianDark();
            return;
          }
          if (!yebianSeenRoot && Date.now() - yebianMountedAt < 8000) return;
          yebianInvisibleTicks += 1;
          if (yebianInvisibleTicks === 2) removeYebianDark();
        } catch { /* ignore */ }
      }, 1000);
      window.__yebianDarkTimer = timer;
    }

    const TABS = [
      ['rooms', '房间'], ['sessions', '会话'], ['personas', '人设'], ['memory', '记忆'],
      ['stickers', '表情'], ['backgrounds', '背景'], ['music', '音乐'], ['templates', '模板'], ['api', '接入'],
    ];

    function Shell() {
      const [tab, setTab] = useState('rooms');
      const [room, setRoom] = useState('room1');
      const [boot, setBoot] = useState(null);
      const [bootErr, setBootErr] = useState('');
      const [toast, setToast] = useState(null);
      const [memFocus, setMemFocus] = useState(null);
      const toastTimer = useRef(0);
      const bgm = useBgm();
      useYebianDark();

      const show = useCallback((text, kind) => {
        setToast({ text, kind: kind || 'info' });
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 4000);
      }, []);

      const reload = useCallback(async () => {
        const r = await jget(API + '/bootstrap');
        if (!r.ok) { setBootErr(r.error || '读不到插件数据'); return false; }
        CSRF = r.csrf || '';
        setBoot(r);
        setBootErr('');
        return true;
      }, []);

      useEffect(() => { reload(); }, [reload]);

      // 卸载/切走时收尾：停掉全局 BGM，清掉 toast 计时器。
      useEffect(() => () => {
        try { if (window.__YEBIAN_AUDIO__) window.__YEBIAN_AUDIO__.pause(); } catch { /* ignore */ }
        clearTimeout(toastTimer.current);
      }, []);

      const openSession = useCallback(async (s) => {
        if (!s) return;
        const patch = s.room === 'room2'
          ? { room2: { sessionId: s.id, cast: s.cast || [] } }
          : { room1: { sessionId: s.id, personaId: (s.cast || [])[0] || '' } };
        const r = await api('POST', '/config', { rooms: patch });
        if (!r.ok) { show(r.error, 'error'); return; }
        setRoom(s.room === 'room2' ? 'room2' : 'room1');
        setTab('rooms');
        await reload();
      }, [reload, show]);

      if (!boot) {
        return h('div', { style: { padding: 40, color: T.muted, fontSize: 13 } },
          bootErr
            ? h('div', null, '夜笺没能启动：' + bootErr, h('div', { style: { marginTop: 10 } }, h(Btn, { onClick: reload }, '重试')))
            : '夜笺正在打开…');
      }

      const personas = boot.personas || [];
      const sessions = boot.sessions || [];
      const assets = boot.assets || [];
      const pmap = byId(personas);

      const page = (() => {
        if (tab === 'rooms') {
          return h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 } },
            h('div', { style: { ...row, marginBottom: 12, flex: '0 0 auto' } },
              h(Btn, { primary: room === 'room1', onClick: () => setRoom('room1') }, '房间一 · 对谈'),
              h(Btn, { primary: room === 'room2', onClick: () => setRoom('room2') }, '房间二 · 剧场'),
              h('div', { style: { flex: 1 } }),
              h('div', { style: { fontSize: 11, color: 'rgba(238,242,255,0.78)' } }, '只写虚构成年人 · 18+')),
            room === 'room1'
              ? h(Room1, { boot, personas, sessions, assets, pmap, reload, show, go: setTab, onMemory: (f) => { setMemFocus(f); setTab('memory'); }, bgm })
              : h(Room2, { boot, personas, sessions, assets, pmap, reload, show, bgm }),
          );
        }
        if (tab === 'sessions') return h(SessionsPage, { sessions, pmap, reload, show, openSession });
        if (tab === 'personas') return h(PersonasPage, { personas, reload, show });
        if (tab === 'memory') return h(MemoryPage, { sessions, personas, pmap, focus: memFocus, show, reload });
        if (tab === 'stickers') return h(StickersPage, { personas, show, reload });
        if (tab === 'backgrounds') return h(BackgroundsPage, { assets, boot, reload, show });
        if (tab === 'music') return h(MusicPage, { assets, boot, reload, show, bgm });
        if (tab === 'templates') return h(TemplatesPage, { boot, reload, show });
        if (tab === 'api') return h(ApiPage, { boot, reload, show });
        return null;
      })();

      // 所有页签统一：星空底不动，内容以玻璃面板浮在上面。
      const roomCfg = boot.rooms[room] || {};
      const wallName = String(roomCfg.wallpaper || '').replace(/^asset:/, '') || defaultWall(assets);
      const headColor = '#eef2ff';
      const headMuted = 'rgba(232,238,255,0.66)';
      const tabLine = 'rgba(255,255,255,0.12)';

      return h('div', {
        id: 'yebian-root',
        style: {
          position: 'relative', height: '100%', minHeight: 0,
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          background: '#0b1020',
          color: headColor, fontSize: 13,
        },
      },
        // 焦点可见：浅色玻璃底上不能只靠浏览器默认。
        h('style', null,
          '#yebian-root input:focus-visible, #yebian-root textarea:focus-visible, #yebian-root select:focus-visible {'
          + ' outline: 2px solid #7c96ff; outline-offset: 1px; }'),
        h(Wallpaper, { assets, name: wallName, full: true }),
        h('div', {
          style: {
            position: 'absolute', inset: 0, pointerEvents: 'none',
            background: 'linear-gradient(180deg, rgba(6,10,20,0.46) 0%, rgba(6,10,20,0.68) 100%)',
          },
        }),
        h('div', { style: { position: 'relative', zIndex: 2, padding: '16px 22px 0' } },
          h('div', { style: { maxWidth: 1080, margin: '0 auto' } },
            h('div', { style: { ...row, marginBottom: 6 } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } }, h(Icon), h('div', { style: { fontSize: 18, fontWeight: 600 } }, '夜笺')),
              h('div', { style: { flex: 1 } }),
              boot.llm && boot.llm.hasKey
                ? h('div', { style: { fontSize: 11, color: headMuted } }, '接入：' + (boot.llm.model || '未命名模型'))
                : h('div', { style: { fontSize: 11, color: '#e6b878' } }, '还没接 API'),
            ),
            h('div', { style: { fontSize: 11, color: headMuted, marginBottom: 14 } }, '数据只在这个插件自己的目录里：' + (boot.dir || '')),
            h('div', { style: { ...row, gap: 4, marginBottom: 4, borderBottom: '1px solid ' + tabLine, paddingBottom: 10 } },
              TABS.map(([id, name]) => h('button', {
                key: id, type: 'button', onClick: () => setTab(id),
                style: {
                  border: 'none', background: 'transparent', cursor: 'pointer',
                  color: tab === id ? headColor : headMuted,
                  borderBottom: '2px solid ' + (tab === id ? '#dfe6ff' : 'transparent'),
                  padding: '6px 12px', fontSize: 13, fontFamily: 'inherit',
                  fontWeight: tab === id ? 600 : 400,
                },
              }, name)),
            ),
          ),
        ),
        h('div', {
          style: {
            position: 'relative', zIndex: 2, flex: 1, minHeight: 0,
            overflowY: 'auto', overflowX: 'hidden',
            // 房间页要「填满一屏」，不留下 40px 底边导致外层再滚一层。
            padding: tab === 'rooms' ? '14px 22px 14px' : '14px 22px 40px',
          },
        },
          h('div', {
            style: { maxWidth: 1080, margin: '0 auto', height: tab === 'rooms' ? '100%' : 'auto' },
          }, page)),
        toast ? h('div', {
          style: {
            position: 'fixed', left: '50%', bottom: 26, transform: 'translateX(-50%)',
            maxWidth: 560, background: T.l1, color: T.text,
            border: '1px solid ' + (toast.kind === 'error' ? '#b4544f' : T.b1),
            borderRadius: 10, padding: '10px 16px', fontSize: 12, lineHeight: 1.6,
            boxShadow: '0 6px 24px rgba(0,0,0,0.25)', zIndex: 60,
          },
        }, toast.text) : null,
      );
    }

    // ── 房间一 ─────────────────────────────────────────────────────
    function Room1({ boot, personas, sessions, assets, pmap, reload, show, onMemory, bgm }) {
      const roomCfg = boot.rooms.room1 || {};
      const [personaId, setPersonaId] = useState(roomCfg.personaId || '');
      const [sessionId, setSessionId] = useState(roomCfg.sessionId || '');
      const [events, setEvents] = useState([]);
      const [draft, setDraft] = useState('');
      const [busy, setBusy] = useState(false);
      const [picker, setPicker] = useState(false);
      const [stickers, setStickers] = useState([]);
      const scroller = useRef(null);
      const persona = pmap.get(personaId) || null;
      const list = sessions.filter((s) => s.room === 'room1');
      const soloPersonas = personas.filter((p) => p.scope !== 'cast');

      useEffect(() => {
        if (!sessionId) { setEvents([]); return undefined; }
        let alive = true;
        jget(API + '/session?id=' + encodeURIComponent(sessionId)).then((r) => {
          if (!alive) return;
          if (r.ok) setEvents(r.events || []);
          else show('读会话失败：' + r.error, 'error');
        });
        return () => { alive = false; };
      }, [sessionId, show]);

      useEffect(() => {
        let alive = true;
        if (!personaId) { setStickers([]); return undefined; }
        jget(API + '/stickers?persona=' + encodeURIComponent(personaId)).then((r) => {
          if (alive && r.ok) setStickers(r.items || []);
        });
        return () => { alive = false; };
      }, [personaId]);

      useEffect(() => {
        if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
      }, [events.length, busy]);

      const saveRoom = async (patch) => {
        const r = await api('POST', '/config', { rooms: { room1: patch } });
        if (!r.ok) show(r.error, 'error');
        return r.ok;
      };

      const pickPersona = async (id) => {
        setPersonaId(id);
        if (sessionId) {
          const r = await api('PUT', '/session', { id: sessionId, cast: [id] });
          if (!r.ok) show(r.error, 'error');
        }
        await saveRoom({ personaId: id });
        await reload();
      };

      const newSession = async () => {
        if (!persona) { show('先挑一个人设。', 'error'); return; }
        const r = await api('POST', '/session', { room: 'room1', cast: [persona.id], title: '和' + persona.name + '的对话' });
        if (!r.ok) { show(r.error, 'error'); return; }
        setSessionId(r.item.id);
        setEvents([]);
        await saveRoom({ personaId: persona.id, sessionId: r.item.id });
        await reload();
      };

      const openSess = async (id) => {
        setSessionId(id);
        const s = list.find((x) => x.id === id);
        if (s && s.cast && s.cast[0]) setPersonaId(s.cast[0]);
        await saveRoom({ sessionId: id, personaId: s && s.cast ? s.cast[0] : personaId });
        await reload();
      };

      const send = async () => {
        const text = draft.trim();
        if (!text || busy) return;
        if (!persona) { show('先挑一个人设。', 'error'); return; }
        if (!sessionId) { show('先开一段新对话。', 'error'); return; }
        setBusy(true);
        setDraft('');
        const r = await api('POST', '/chat', { sessionId, personaId: persona.id, text });
        setBusy(false);
        if (!r.ok) { setDraft(text); show(r.error, 'error'); return; }
        setEvents((prev) => [...prev, ...(r.events || [])]);
        reload();
      };

      const sendSticker = async (st) => {
        if (!sessionId || !persona) { show('先开一段对话。', 'error'); return; }
        setPicker(false);
        const r = await api('POST', '/event', {
          sessionId,
          event: { kind: 'sticker', role: 'user', sticker: st.file, personaId: persona.id },
        });
        if (!r.ok) { show(r.error, 'error'); return; }
        setEvents((prev) => [...prev, ...(r.events || [])]);
      };

      const bgmName = String(roomCfg.bgm || '');

      return h('div', { style: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } },
        h('div', {
          style: {
            position: 'relative', borderRadius: 16, overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.14)',
            background: 'rgba(8,12,22,0.16)',
            backdropFilter: 'blur(3px) saturate(1.05)',
            WebkitBackdropFilter: 'blur(3px) saturate(1.05)',
            boxShadow: '0 24px 70px rgba(0,0,0,0.26)',
            flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
          },
        },
          h('div', { style: { position: 'relative', zIndex: 1, padding: '14px 16px', ...row, borderBottom: '1px solid rgba(255,255,255,0.12)' } },
            h(Avatar, { persona, size: 34 }),
            h('div', { style: { minWidth: 0 } },
              h('div', { style: { fontWeight: 600, fontSize: 14 } }, persona ? persona.name : '还没选人设'),
              h('div', { style: { fontSize: 11, color: 'rgba(255,255,255,0.72)' } },
                persona ? (persona.age + ' 岁' + (persona.tagline ? ' · ' + persona.tagline : '')) : '去「人设」页建一个，或从下面挑'),
            ),
            h('div', { style: { flex: 1 } }),
            h('select', {
              value: personaId, onChange: (e) => pickPersona(e.target.value),
              style: { ...input, width: 150, background: 'rgba(0,0,0,0.35)', color: '#eef2ff' },
            }, h('option', { value: '' }, '选人设…'), soloPersonas.map((p) => h('option', { key: p.id, value: p.id }, p.name))),
            h('select', {
              value: sessionId, onChange: (e) => (e.target.value ? openSess(e.target.value) : setSessionId('')),
              style: { ...input, width: 170, background: 'rgba(0,0,0,0.35)', color: '#eef2ff' },
            }, h('option', { value: '' }, '新对话…'), list.map((s) => h('option', { key: s.id, value: s.id }, s.title))),
            h(Btn, { small: true, onClick: newSession }, '＋ 新对话'),
            bgmName ? h(Btn, {
              small: true,
              onClick: () => (bgm.state.playing && bgm.state.name === bgmName ? bgm.stop() : bgm.play(bgmName)),
            }, (bgm.state.playing && bgm.state.name === bgmName) ? '♪ 停' : '♪ 播') : null,
            h(Btn, {
              small: true,
              onClick: () => onMemory({ sessionId, personaId }),
              disabled: !sessionId,
            }, '记忆'),
          ),
          h('div', {
            ref: scroller,
            style: { position: 'relative', zIndex: 1, flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 18px 6px' },
          },
            events.length === 0
              ? h(Empty, {
                light: true,
                title: persona ? ('和' + persona.name + '说第一句话') : '还没有开始',
                hint: sessionId ? '在下面输入就行。她说的话会出现在左边。' : (persona ? '点右上角「＋ 新对话」开始。' : '先选一个人设，再开新对话。'),
              })
              : events.map((e) => h(Bubble, { key: e.id, e, pmap, stickers })),
            busy ? h('div', { style: { fontSize: 12, color: 'rgba(232,238,255,0.62)', padding: '8px 2px' } }, '正在写…') : null,
          ),
          h('div', { style: { position: 'relative', zIndex: 1, padding: 12, borderTop: '1px solid rgba(255,255,255,0.12)', background: 'rgba(0,0,0,0.12)' } },
            h('div', { style: { display: 'flex', gap: 8, alignItems: 'flex-end' } },
              h('button', {
                type: 'button', title: '发表情', disabled: !sessionId,
                onClick: () => setPicker((v) => !v),
                style: { ...btn(false), padding: '8px 10px', background: 'rgba(0,0,0,0.32)', color: '#eef2ff' },
              }, '☺'),
              h('textarea', {
                value: draft, onChange: (e) => setDraft(e.target.value), rows: 1,
                placeholder: sessionId ? '说点什么…（Enter 发送，Shift+Enter 换行）' : '先开一段新对话',
                disabled: !sessionId || busy,
                onKeyDown: (e) => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
                },
                style: { ...input, resize: 'none', minHeight: 38, maxHeight: 120, background: 'rgba(0,0,0,0.32)', color: '#eef2ff' },
              }),
              h(Btn, { primary: true, onClick: send, disabled: !sessionId || busy || !draft.trim() }, busy ? '…' : '发送'),
            ),
            picker ? h('div', {
              style: { marginTop: 8, ...card, maxHeight: 180, overflowY: 'auto', background: T.l1 },
            },
              stickers.length === 0
                ? h('div', { style: { fontSize: 12, color: T.muted } }, '这个角色还没有表情图。去「表情」页上传，标好标签后可以写 [[表情:标签]] 让她自己发。')
                : h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 8 } },
                  stickers.map((st) => h('button', {
                    key: st.file, type: 'button', onClick: () => sendSticker(st),
                    style: { border: '1px solid ' + T.b1, borderRadius: 8, background: T.l2, padding: 4, cursor: 'pointer' },
                  }, h('img', { src: assetUrl('sticker', st.file, personaId), alt: st.label, style: { width: 64, height: 64, objectFit: 'cover', borderRadius: 6, display: 'block' } }))),
                )) : null,
          ),
        ),
      );
    }

    function Bubble({ e, pmap, stickers }) {
      if (e.kind === 'note') {
        return h('div', { style: { textAlign: 'center', fontSize: 11, color: T.muted, margin: '8px 0' } }, e.text);
      }
      if (e.role === 'user') {
        if (e.kind === 'sticker') {
          return h('div', { style: { display: 'flex', justifyContent: 'flex-end', margin: '8px 0' } },
            h('img', { src: assetUrl('sticker', e.sticker, e.personaId), alt: '', style: { width: 96, borderRadius: 10 } }));
        }
        return h('div', { style: { display: 'flex', justifyContent: 'flex-end', margin: '8px 0' } },
          h('div', {
            style: {
              maxWidth: '76%', background: 'rgba(60, 92, 190, 0.55)', color: '#fff',
              borderRadius: '12px 12px 4px 12px', padding: '9px 12px', fontSize: 13, lineHeight: 1.75,
              whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            },
          }, e.text));
      }
      const p = pmap.get(e.personaId);
      const body = e.kind === 'sticker'
        ? h('img', { src: assetUrl('sticker', e.sticker, e.personaId), alt: '', style: { width: 108, borderRadius: 10 } })
        : h('div', { style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, renderRich(e.text, stickers, e.personaId));
      return h('div', { style: { display: 'flex', gap: 8, margin: '10px 0', alignItems: 'flex-start' } },
        h(Avatar, { persona: p, size: 30 }),
        h('div', { style: { maxWidth: '76%' } },
          h('div', { style: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginBottom: 3 } }, p ? p.name : '她'),
          h('div', {
            style: {
              background: 'rgba(24, 28, 40, 0.72)', color: '#f2f4ff',
              borderRadius: '4px 12px 12px 12px', padding: '9px 12px',
              fontSize: 13, lineHeight: 1.8,
            },
          }, body)));
    }

    // ── 房间二 ─────────────────────────────────────────────────────
    function Room2({ boot, personas, sessions, assets, pmap, reload, show, bgm }) {
      const roomCfg = boot.rooms.room2 || {};
      const [cast, setCast] = useState(Array.isArray(roomCfg.cast) ? roomCfg.cast : []);
      const [scene, setScene] = useState(roomCfg.scene || '');
      const [sessionId, setSessionId] = useState(roomCfg.sessionId || '');
      const [events, setEvents] = useState([]);
      const [busy, setBusy] = useState(false);
      const [auto, setAuto] = useState(!!roomCfg.auto);
      const [instruction, setInstruction] = useState('');
      const [err, setErr] = useState('');
      const scroller = useRef(null);
      const busyRef = useRef(false);
      const sidRef = useRef('');
      busyRef.current = busy;
      sidRef.current = sessionId;
      const castPersonas = cast.map((id) => pmap.get(id)).filter(Boolean);
      const roomSessions = sessions.filter((s) => s.room === 'room2');
      const castPool = personas.filter((p) => p.scope !== 'solo');

      useEffect(() => {
        if (!sessionId) { setEvents([]); return undefined; }
        let alive = true;
        jget(API + '/session?id=' + encodeURIComponent(sessionId)).then((r) => {
          if (!alive) return;
          if (r.ok) {
            setEvents(r.events || []);
            setCast(r.meta.cast || []);
            setScene(r.meta.scene || '');
          } else show('读会话失败：' + r.error, 'error');
        });
        return () => { alive = false; };
      }, [sessionId, show]);

      useEffect(() => {
        if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
      }, [events.length, busy]);

      const saveRoom = async (patch) => {
        const r = await api('POST', '/config', { rooms: { room2: patch } });
        if (!r.ok) show(r.error, 'error');
        return r.ok;
      };

      const toggleCast = (id) => {
        setCast((prev) => {
          if (prev.includes(id)) return prev.filter((x) => x !== id);
          return [...prev, id];
        });
      };

      const start = async () => {
        if (cast.length < 2) { show('剧场至少要 2 个角色。', 'error'); return; }
        const r = await api('POST', '/session', { room: 'room2', cast, scene, title: castPersonas.map((p) => p.name).join(' × ') });
        if (!r.ok) { show(r.error, 'error'); return; }
        setSessionId(r.item.id);
        setEvents([]);
        setErr('');
        await saveRoom({ sessionId: r.item.id, cast, scene });
        await reload();
      };

      const next = useCallback(async (extra) => {
        if (!sidRef.current || busyRef.current) return;
        setBusy(true);
        setErr('');
        const r = await api('POST', '/scene', {
          sessionId: sidRef.current,
          instruction: extra == null ? '' : extra,
        });
        setBusy(false);
        if (!r.ok) { setErr(r.error); setAuto(false); return; }
        if (r.warning) { setErr(r.warning); show(r.warning, 'error'); }
        setEvents((prev) => [...prev, ...(r.events || [])]);
        reload();
      }, [reload, show]);

      useEffect(() => {
        if (!auto || !sessionId) return undefined;
        const iv = Math.max(4, Number(boot.rooms.room2.intervalSec) || 12) * 1000;
        const t = setInterval(() => { next(); }, iv);
        return () => clearInterval(t);
      }, [auto, sessionId, boot.rooms.room2.intervalSec, next]);

      const setAutoSafe = (v) => {
        setAuto(v);
        saveRoom({ auto: v });
      };

      const newScene = async () => {
        setSessionId('');
        setEvents([]);
        setErr('');
        await saveRoom({ sessionId: '', cast, scene });
      };

      const bgmName = String(roomCfg.bgm || '');

      if (!sessionId) {
        return h('div', { style: { ...card, color: T.text, overflowY: 'auto' } },
          h('div', { style: { fontSize: 14, fontWeight: 600, marginBottom: 4 } }, '开一场戏'),
          h('div', { style: { fontSize: 12, color: T.muted, marginBottom: 14, lineHeight: 1.7 } },
            '挑 2 个以上角色（不设上限），写一句场景，然后让她们自己演。旁白会把镜头接起来。'),
          h(Field, { label: '角色（已选 ' + cast.length + '，至少 2 个，不设上限）' },
            h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8 } },
              castPool.map((p) => {
                const on = cast.includes(p.id);
                return h('button', {
                  key: p.id, type: 'button', onClick: () => toggleCast(p.id),
                  style: {
                    display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left',
                    border: '1px solid ' + (on ? T.brand : T.b1),
                    background: on ? 'rgba(90,120,220,0.14)' : T.l2,
                    borderRadius: 10, padding: 8, cursor: 'pointer', color: T.text, fontFamily: 'inherit',
                  },
                }, h(Avatar, { persona: p, size: 30 }),
                  h('div', { style: { minWidth: 0 } },
                    h('div', { style: { fontSize: 12, fontWeight: 600 } }, p.name + (on ? ' ✓' : '')),
                    h('div', { style: { fontSize: 10, color: T.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, p.tagline || (p.age + ' 岁'))));
              })),
            castPool.length === 0 ? h('div', { style: { fontSize: 12, color: T.muted } }, '还没有人设。去「人设」页先建两个。') : null),
          h(Field, { label: '场景（地点 / 时间 / 正在发生什么）' },
            h('textarea', {
              value: scene, onChange: (e) => setScene(e.target.value), rows: 4,
              placeholder: '例如：深夜的便利店，雨刚停，货架间的灯管在响。她们已经三年没见了。',
              style: { ...input, resize: 'vertical' },
            })),
          h('div', { style: row },
            h(Btn, {
              primary: true,
              onClick: start,
              disabled: cast.length < 2,
            }, cast.length < 2 ? (cast.length === 0 ? '先选 2 个角色' : '再选 1 个角色') : '开始'),
            err ? h('div', { style: { color: '#d08a85', fontSize: 12 } }, err) : null),
          cast.length < 2
            ? h('div', { style: { fontSize: 11, color: T.muted, marginTop: 8, lineHeight: 1.6 } },
              cast.length === 0 ? '剧场要两个人才能演：点上面的角色卡选中，选多少个都行。' : '还差 1 个角色：再点一张卡，按钮就会亮。')
            : null,
        );
      }

      return h('div', {
        style: {
          position: 'relative', borderRadius: 16, overflow: 'hidden',
          border: '1px solid rgba(255,255,255,0.14)',
          background: 'rgba(8,12,22,0.20)',
          backdropFilter: 'blur(4px) saturate(1.06)',
          WebkitBackdropFilter: 'blur(4px) saturate(1.06)',
          boxShadow: '0 24px 70px rgba(0,0,0,0.26)',
          flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
        },
      },
        h('div', { style: { position: 'relative', zIndex: 1, padding: '12px 16px', ...row, flexWrap: 'wrap', rowGap: 6, borderBottom: '1px solid rgba(255,255,255,0.12)' } },
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 96, overflowY: 'auto', minWidth: 0 } },
            castPersonas.map((p) => h('div', { key: p.id, style: { display: 'flex', alignItems: 'center', gap: 6 } },
              h(Avatar, { persona: p, size: 28 }), h('span', { style: { fontSize: 12 } }, p.name)))),
          h('div', { style: { flex: 1 } }),
          h('select', {
            value: sessionId, onChange: async (e) => {
              const v = e.target.value;
              if (!v) { newScene(); return; }
              setSessionId(v);
              await saveRoom({ sessionId: v });
            },
            style: { ...input, width: 180, background: 'rgba(0,0,0,0.35)', color: '#eef2ff' },
          }, h('option', { value: '' }, '新开一场…'), roomSessions.map((s) => h('option', { key: s.id, value: s.id }, s.title))),
          bgmName ? h(Btn, {
            small: true,
            onClick: () => (bgm.state.playing && bgm.state.name === bgmName ? bgm.stop() : bgm.play(bgmName)),
          }, (bgm.state.playing && bgm.state.name === bgmName) ? '♪ 停' : '♪ 播') : null,
          h(Btn, { small: true, primary: auto, onClick: () => setAutoSafe(!auto) }, auto ? '自动连播：开' : '自动连播：关'),
          h(Btn, { small: true, primary: true, onClick: () => next(), disabled: busy }, busy ? '演着…' : '继续'),
        ),
        h('div', { ref: scroller, style: { position: 'relative', zIndex: 1, flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 20px 8px' } },
          events.length === 0
            ? h(Empty, { light: true, title: '这一幕还没开始', hint: '点「继续」或打开自动连播，让她们自己动起来。' })
            : events.map((e) => h(Beat, { key: e.id, e, pmap })),
          busy ? h('div', { style: { fontSize: 12, color: 'rgba(232,238,255,0.62)', padding: '10px 2px' } }, '镜头在走…') : null,
        ),
        err ? h('div', { style: { position: 'relative', zIndex: 1, padding: '0 16px 6px', color: '#d08a85', fontSize: 12, lineHeight: 1.6 } }, err) : null,
        h('div', { style: { position: 'relative', zIndex: 1, padding: 12, borderTop: '1px solid rgba(255,255,255,0.12)', background: 'rgba(0,0,0,0.18)' } },
          h('div', { style: { display: 'flex', gap: 8 } },
            h('input', {
              value: instruction, onChange: (e) => setInstruction(e.target.value),
              placeholder: '给这一段的提示（可空）：让气氛更近一点 / 有人敲门 / 把话挑明…',
              onKeyDown: (e) => {
                if (e.key === 'Enter') { e.preventDefault(); const v = instruction.trim(); setInstruction(''); next(v); }
              },
              style: { ...input, background: 'rgba(0,0,0,0.32)', color: '#eef2ff' },
            }),
            h(Btn, { onClick: () => { const v = instruction.trim(); setInstruction(''); next(v); }, disabled: busy }, '带提示继续'),
            h(Btn, { onClick: newScene }, '收场'),
          )),
      );
    }

    function Beat({ e, pmap }) {
      if (e.kind === 'narration') {
        return h('div', { style: { textAlign: 'center', color: 'rgba(255,255,255,0.78)', fontSize: 12.5, lineHeight: 1.9, margin: '12px 8px', fontStyle: 'italic' } }, e.text);
      }
      if (e.kind === 'note') {
        return h('div', { style: { textAlign: 'center', color: T.muted, fontSize: 11, margin: '8px 0' } }, e.text);
      }
      const p = pmap.get(e.personaId);
      return h('div', { style: { display: 'flex', gap: 8, margin: '10px 0', alignItems: 'flex-start' } },
        h(Avatar, { persona: p, size: 30 }),
        h('div', { style: { maxWidth: '78%' } },
          h('div', { style: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginBottom: 3 } }, p ? p.name : '某人'),
          h('div', {
            style: {
              background: 'rgba(24,28,40,0.72)', color: '#f2f4ff',
              borderRadius: '4px 12px 12px 12px', padding: '9px 12px',
              fontSize: 13, lineHeight: 1.8, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            },
          }, e.text)));
    }

    // ── 会话页 ─────────────────────────────────────────────────────
    function SessionsPage({ sessions, pmap, reload, show, openSession }) {
      const [filter, setFilter] = useState('all');
      const list = sessions.filter((s) => filter === 'all' || s.room === filter);
      const rename = async (s) => {
        const title = window.prompt('改个名字', s.title);
        if (!title || title === s.title) return;
        const r = await api('PUT', '/session', { id: s.id, title });
        if (!r.ok) { show(r.error, 'error'); return; }
        reload();
      };
      const del = async (s) => {
        if (!window.confirm('删掉「' + s.title + '」？它和它的记忆会一起消失，不能撤销。')) return;
        const r = await api('DELETE', '/session?id=' + encodeURIComponent(s.id));
        if (!r.ok) { show(r.error, 'error'); return; }
        reload();
      };
      const exportMd = (s) => {
        const a = document.createElement('a');
        a.href = API + '/session/export?id=' + encodeURIComponent(s.id);
        a.download = (s.title || 'yebian') + '.md';
        document.body.appendChild(a);
        a.click();
        a.remove();
      };
      return h('div', null,
        h('div', { style: { ...row, marginBottom: 12 } },
          h(Btn, { primary: filter === 'all', onClick: () => setFilter('all') }, '全部'),
          h(Btn, { primary: filter === 'room1', onClick: () => setFilter('room1') }, '对谈'),
          h(Btn, { primary: filter === 'room2', onClick: () => setFilter('room2') }, '剧场'),
          h('div', { style: { flex: 1 } }),
          h('div', { style: { fontSize: 11, color: T.muted } }, list.length + ' 段')),
        list.length === 0
          ? h(Empty, { title: '没有会话', hint: '去「房间」里开一段。' })
          : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
            list.map((s) => {
              const names = (s.cast || []).map((id) => (pmap.get(id) || {}).name).filter(Boolean).join(' × ');
              return h('div', { key: s.id, style: { ...card, padding: 12, display: 'flex', alignItems: 'center', gap: 10 } },
                h('div', { style: { fontSize: 10, padding: '2px 7px', borderRadius: 20, border: '1px solid ' + T.b1, color: T.muted } }, s.room === 'room2' ? '剧场' : '对谈'),
                h('div', { style: { flex: 1, minWidth: 0 } },
                  h('div', { style: { fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, s.title),
                  h('div', { style: { fontSize: 11, color: T.muted, marginTop: 2 } },
                    [names, (s.messageCount || 0) + ' 条', fmtTime(s.updatedAt)].filter(Boolean).join(' · '))),
                h(Btn, { small: true, primary: true, onClick: () => openSession(s) }, '打开'),
                h(Btn, { small: true, onClick: () => rename(s) }, '改名'),
                h(Btn, { small: true, onClick: () => exportMd(s) }, '导出'),
                h(Btn, { small: true, onClick: () => del(s) }, '删除'));
            })));
    }

    // ── 人设页 ─────────────────────────────────────────────────────
    const EMPTY_PERSONA = {
      id: '', name: '', age: '', gender: '', pronouns: '', tagline: '',
      personality: '', appearance: '', speechStyle: '', behavior: '', backstory: '', relationship: '',
      scope: 'both', avatar: '',
    };

    function PersonasPage({ personas, reload, show }) {
      const [draft, setDraft] = useState(null);
      const [busy, setBusy] = useState(false);
      const [err, setErr] = useState('');

      const startNew = () => { setDraft({ ...EMPTY_PERSONA }); setErr(''); };
      const startEdit = (p) => { setDraft({ ...p }); setErr(''); };
      const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));

      const save = async () => {
        setErr('');
        if (!draft.name.trim()) { setErr('名字不能为空。'); return; }
        const age = Number(draft.age);
        if (!Number.isFinite(age) || age < 18) { setErr('年龄必须填 18 或以上：这个插件只写虚构成年人。'); return; }
        setBusy(true);
        const r = await api('POST', '/persona', draft);
        setBusy(false);
        if (!r.ok) { setErr(r.error); return; }
        setDraft(null);
        show('已保存：' + r.item.name);
        reload();
      };

      const del = async (p) => {
        if (!window.confirm('删掉「' + p.name + '」和她的表情图库？')) return;
        const r = await api('DELETE', '/persona?id=' + encodeURIComponent(p.id));
        if (!r.ok) { show(r.error, 'error'); return; }
        reload();
      };

      const uploadAvatar = async (file) => {
        const r = await uploadImage('avatar', file);
        if (!r.ok) { setErr(r.error); return; }
        setDraft((d) => ({ ...d, avatar: r.file.name }));
      };

      return h('div', null,
        h('div', { style: { ...row, marginBottom: 12 } },
          h(Btn, { primary: true, onClick: startNew }, '＋ 新建人设'),
          h('div', { style: { flex: 1 } }),
          h('div', { style: { fontSize: 11, color: T.muted } }, '年龄必填且 ≥18；每个角色的图库各存各的')),
        draft ? h('div', { style: { ...card, marginBottom: 14 } },
          h('div', { style: { fontSize: 14, fontWeight: 600, marginBottom: 12 } }, draft.id ? '编辑：' + draft.name : '新建角色'),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 } },
            h(Field, { label: '名字 *' }, h('input', { value: draft.name, onChange: set('name'), style: input })),
            h(Field, { label: '年龄 *（≥18）' }, h('input', { type: 'number', min: 18, max: 200, value: draft.age, onChange: set('age'), style: input })),
            h(Field, { label: '性别 / 称谓' }, h('input', { value: draft.gender, onChange: set('gender'), placeholder: '女 / 男 / 其他', style: input })),
            h(Field, { label: '可用房间' }, h('select', { value: draft.scope, onChange: set('scope'), style: input },
              h('option', { value: 'both' }, '两个房间都可以'),
              h('option', { value: 'solo' }, '只用于对谈'),
              h('option', { value: 'cast' }, '只用于剧场'))),
          ),
          h(Field, { label: '一句话' }, h('input', { value: draft.tagline, onChange: set('tagline'), placeholder: '她给人的第一印象', style: input })),
          h(Field, { label: '头像' },
            h('div', { style: { ...row } },
              h(Avatar, { persona: draft, size: 54 }),
              h('label', { style: { ...btn(false), display: 'inline-block' } },
                '选图片',
                h('input', {
                  type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', style: { display: 'none' },
                  onChange: (e) => { const f = e.target.files && e.target.files[0]; if (f) uploadAvatar(f); e.target.value = ''; },
                })))),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 } },
            h(Field, { label: '性格' }, h('textarea', { value: draft.personality, onChange: set('personality'), rows: 4, style: { ...input, resize: 'vertical' } })),
            h(Field, { label: '外形' }, h('textarea', { value: draft.appearance, onChange: set('appearance'), rows: 4, style: { ...input, resize: 'vertical' } })),
            h(Field, { label: '说话方式' }, h('textarea', { value: draft.speechStyle, onChange: set('speechStyle'), rows: 4, style: { ...input, resize: 'vertical' } })),
            h(Field, { label: '行为习惯 / 小动作' }, h('textarea', { value: draft.behavior, onChange: set('behavior'), rows: 4, style: { ...input, resize: 'vertical' } })),
          ),
          h(Field, { label: '经历' }, h('textarea', { value: draft.backstory, onChange: set('backstory'), rows: 4, style: { ...input, resize: 'vertical' } })),
          h(Field, { label: '她和你（或对方）的关系' }, h('textarea', { value: draft.relationship, onChange: set('relationship'), rows: 2, style: { ...input, resize: 'vertical' } })),
          err ? h('div', { style: { color: '#d08a85', fontSize: 12, marginBottom: 10 } }, err) : null,
          h('div', { style: row },
            h(Btn, { primary: true, onClick: save, disabled: busy }, busy ? '保存中…' : '保存'),
            h(Btn, { onClick: () => { setDraft(null); setErr(''); } }, '取消'))) : null,
        personas.length === 0
          ? h(Empty, { title: '还没有人设', hint: '建一个成年角色：名字、年龄、性格、说话方式。年龄低于 18 会拒绝保存。' })
          : h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 } },
            personas.map((p) => h('div', { key: p.id, style: { ...card, display: 'flex', gap: 10, alignItems: 'flex-start' } },
              h(Avatar, { persona: p, size: 46 }),
              h('div', { style: { flex: 1, minWidth: 0 } },
                h('div', { style: { fontSize: 13, fontWeight: 600 } }, p.name + ' · ' + p.age),
                h('div', { style: { fontSize: 11, color: T.muted, margin: '2px 0 8px', lineHeight: 1.6, maxHeight: 48, overflow: 'hidden' } }, p.tagline || p.personality || '（没写介绍）'),
                h('div', { style: { ...row, gap: 6 } },
                  h(Btn, { small: true, onClick: () => startEdit(p) }, '编辑'),
                  h(Btn, { small: true, onClick: () => del(p) }, '删除')))))));
    }

    // ── 记忆页 ─────────────────────────────────────────────────────
    function MemoryPage({ sessions, personas, pmap, focus, show }) {
      const [sid, setSid] = useState(focus && focus.sessionId ? focus.sessionId : (sessions[0] && sessions[0].id) || '');
      const [pid, setPid] = useState(focus && focus.personaId ? focus.personaId : '');
      const [items, setItems] = useState([]);
      const [text, setText] = useState('');
      const [busy, setBusy] = useState(false);
      const sess = sessions.find((s) => s.id === sid) || null;
      const cast = sess ? (sess.cast || []).map((id) => pmap.get(id)).filter(Boolean) : [];

      useEffect(() => {
        if (focus && focus.sessionId) setSid(focus.sessionId);
        if (focus && focus.personaId) setPid(focus.personaId);
      }, [focus]);

      useEffect(() => {
        if (!sess) { setItems([]); return; }
        if (!pid || !(sess.cast || []).includes(pid)) {
          setPid((sess.cast && sess.cast[0]) || '');
        }
      }, [sid, sess, pid]);

      const load = useCallback(async () => {
        if (!sid || !pid) { setItems([]); return; }
        const r = await jget(API + '/memory?session=' + encodeURIComponent(sid) + '&persona=' + encodeURIComponent(pid));
        if (r.ok) setItems(r.items || []);
        else show(r.error, 'error');
      }, [sid, pid, show]);

      useEffect(() => { load(); }, [load]);

      const add = async () => {
        if (!text.trim()) return;
        const r = await api('POST', '/memory?session=' + encodeURIComponent(sid) + '&persona=' + encodeURIComponent(pid), { text });
        if (!r.ok) { show(r.error, 'error'); return; }
        setText('');
        load();
      };
      const del = async (id) => {
        const r = await api('DELETE', '/memory?session=' + encodeURIComponent(sid) + '&persona=' + encodeURIComponent(pid) + '&id=' + encodeURIComponent(id));
        if (!r.ok) { show(r.error, 'error'); return; }
        load();
      };
      const edit = async (item) => {
        const v = window.prompt('改这条记忆', item.text);
        if (v == null || !v.trim()) return;
        const r = await api('PUT', '/memory?session=' + encodeURIComponent(sid) + '&persona=' + encodeURIComponent(pid), { id: item.id, text: v });
        if (!r.ok) { show(r.error, 'error'); return; }
        load();
      };
      const extract = async () => {
        if (!sid || !pid) return;
        setBusy(true);
        const r = await api('POST', '/memory/extract', { sessionId: sid, personaId: pid });
        setBusy(false);
        if (!r.ok) { show(r.error, 'error'); return; }
        if (r.warning) show(r.warning, 'error');
        else show('提炼了 ' + (r.items || []).length + ' 条。');
        load();
      };

      return h('div', null,
        h('div', { style: { fontSize: 12, color: T.muted, marginBottom: 12, lineHeight: 1.7 } },
          '记忆按「会话 × 角色」分文件存：同一个角色在不同会话里各记各的，不会串味。这里写进去的，会进她下一次的提示词。'),
        h('div', { style: { ...row, marginBottom: 12 } },
          h('div', { style: { width: 280 } }, h('select', {
            value: sid, onChange: (e) => setSid(e.target.value), style: input,
          }, h('option', { value: '' }, '选一个会话…'), sessions.map((s) => h('option', { key: s.id, value: s.id }, (s.room === 'room2' ? '[剧场] ' : '[对谈] ') + s.title)))),
          h('div', { style: { width: 200 } }, h('select', {
            value: pid, onChange: (e) => setPid(e.target.value), style: input, disabled: !cast.length,
          }, cast.length === 0 ? h('option', { value: '' }, '先选会话') : cast.map((p) => h('option', { key: p.id, value: p.id }, p.name)))),
          h(Btn, { onClick: extract, disabled: !sid || !pid || busy }, busy ? '提炼中…' : '从本会话提炼')),
        sid && pid ? h('div', { style: { ...card } },
          h('div', { style: { display: 'flex', gap: 8, marginBottom: 10 } },
            h('input', {
              value: text, onChange: (e) => setText(e.target.value), placeholder: '手动加一条：她答应过什么 / 她怕什么 / 你们之间的暗号…',
              onKeyDown: (e) => { if (e.key === 'Enter') add(); }, style: input,
            }),
            h(Btn, { primary: true, onClick: add, disabled: !text.trim() }, '记住')),
          items.length === 0
            ? h('div', { style: { fontSize: 12, color: T.muted, padding: '16px 0' } }, '这个角色在这段会话里还没有记忆。')
            : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              items.map((it) => h('div', { key: it.id, style: { display: 'flex', gap: 8, alignItems: 'center', background: T.l2, borderRadius: 8, padding: '7px 10px' } },
                h('div', { style: { flex: 1, fontSize: 12.5, lineHeight: 1.6, whiteSpace: 'pre-wrap' } }, it.text),
                h('span', { style: { fontSize: 10, color: T.muted } }, it.source === 'extract' ? '提炼' : '手记'),
                h(Btn, { small: true, onClick: () => edit(it) }, '改'),
                h(Btn, { small: true, onClick: () => del(it.id) }, '删')))))
          : h(Empty, { title: '先选会话和角色' }),
      );
    }

    // ── 表情页 ─────────────────────────────────────────────────────
    function StickersPage({ personas, show, reload }) {
      const [pid, setPid] = useState((personas[0] && personas[0].id) || '');
      const [items, setItems] = useState([]);
      const p = personas.find((x) => x.id === pid);
      const load = useCallback(async () => {
        if (!pid) { setItems([]); return; }
        const r = await jget(API + '/stickers?persona=' + encodeURIComponent(pid));
        if (r.ok) setItems(r.items || []);
      }, [pid]);
      useEffect(() => { load(); }, [load]);

      const onFiles = async (files) => {
        for (const f of files) {
          const r = await uploadImage('sticker', f, pid, f.name.replace(/\.[^.]+$/, ''));
          if (!r.ok) { show(r.error, 'error'); break; }
        }
        load();
      };
      const saveLabel = async (it, label) => {
        const r = await api('PUT', '/sticker', { persona: pid, file: it.file, label });
        if (!r.ok) { show(r.error, 'error'); return; }
        load();
      };
      const del = async (it) => {
        if (!window.confirm('删掉这张表情？')) return;
        const r = await api('DELETE', '/delete?p=sticker&pid=' + encodeURIComponent(pid) + '&name=' + encodeURIComponent(it.file));
        if (!r.ok) { show(r.error, 'error'); return; }
        load();
      };

      return h('div', null,
        h('div', { style: { ...row, marginBottom: 12 } },
          h('select', { value: pid, onChange: (e) => setPid(e.target.value), style: { ...input, width: 220 } },
            h('option', { value: '' }, '选角色…'), personas.map((x) => h('option', { key: x.id, value: x.id }, x.name))),
          pid ? h('label', { style: { ...btn(false), display: 'inline-block' } },
            '上传表情',
            h('input', {
              type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', multiple: true, style: { display: 'none' },
              onChange: (e) => { const fs = Array.from(e.target.files || []); if (fs.length) onFiles(fs); e.target.value = ''; },
            })) : null),
        p ? h('div', { style: { fontSize: 12, color: T.muted, marginBottom: 12, lineHeight: 1.7 } },
          '「标签」就是模型能点名的那张图：在对话里她写 [[表情:标签]]，这里就会显示对应的图。标签短一点（害羞 / 生气 / 凑近）。') : null,
        items.length === 0
          ? h(Empty, { title: p ? p.name + ' 还没有表情' : '先选一个角色', hint: p ? '上传几张图，标上情绪名。' : null })
          : h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 } },
            items.map((it) => h('div', { key: it.file, style: { ...card, padding: 10 } },
              h('img', { src: assetUrl('sticker', it.file, pid), alt: it.label, style: { width: '100%', height: 110, objectFit: 'cover', borderRadius: 8, display: 'block', marginBottom: 8 } }),
              h('input', {
                defaultValue: it.label, placeholder: '标签',
                onBlur: (e) => { const v = e.target.value.trim(); if (v && v !== it.label) saveLabel(it, v); },
                style: { ...input, padding: '5px 8px', fontSize: 12, marginBottom: 6 },
              }),
              h('div', { style: { ...row, gap: 4 } },
                h('span', { style: { fontSize: 10, color: T.muted, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, it.file),
                h(Btn, { small: true, onClick: () => del(it) }, '删'))))),
      );
    }

    // ── 背景页 ─────────────────────────────────────────────────────
    function BackgroundsPage({ assets, boot, reload, show }) {
      const items = assets.filter((a) => a.kind === 'image' || a.kind === 'video');
      const upload = async (files) => {
        for (const f of files) {
          const r = await uploadImage('asset', f);
          if (!r.ok) { show(r.error, 'error'); break; }
        }
        reload();
      };
      const setWallpaper = async (room, name) => {
        const r = await api('POST', '/config', { rooms: { [room]: { wallpaper: 'asset:' + name } } });
        if (!r.ok) { show(r.error, 'error'); return; }
        show('已设为' + (room === 'room1' ? '房间一' : '房间二') + '的背景。');
        reload();
      };
      const del = async (name) => {
        if (!window.confirm('删掉素材「' + name + '」？用到它的房间会变回纯色。')) return;
        const r = await api('DELETE', '/delete?p=asset&name=' + encodeURIComponent(name));
        if (!r.ok) { show(r.error, 'error'); return; }
        reload();
      };
      const cur1 = String((boot.rooms.room1 || {}).wallpaper || '').replace(/^asset:/, '');
      const cur2 = String((boot.rooms.room2 || {}).wallpaper || '').replace(/^asset:/, '');

      return h('div', null,
        h('div', {
          onDragOver: (e) => e.preventDefault(),
          onDrop: (e) => { e.preventDefault(); const fs = Array.from(e.dataTransfer.files || []); if (fs.length) upload(fs); },
          style: { ...card, textAlign: 'center', marginBottom: 14, borderStyle: 'dashed', padding: 22 },
        },
          h('div', { style: { fontSize: 13, marginBottom: 4 } }, '把图片或视频拖进来'),
          h('div', { style: { fontSize: 11, color: T.muted, marginBottom: 10 } }, 'png / jpg / gif / webp / mp4 / webm · 单个上限 64MB'),
          h('label', { style: { ...btn(true), display: 'inline-block' } },
            '选择文件',
            h('input', {
              type: 'file', accept: 'image/*,video/*', multiple: true, style: { display: 'none' },
              onChange: (e) => { const fs = Array.from(e.target.files || []); if (fs.length) upload(fs); e.target.value = ''; },
            }))),
        items.length === 0
          ? h(Empty, { title: '还没有背景素材', hint: '拖几张图或循环视频进来。' })
          : h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 } },
            items.map((a) => h('div', { key: a.name, style: { ...card, padding: 8 } },
              a.kind === 'video'
                ? h('video', { src: assetUrl('asset', a.name), muted: true, loop: true, playsInline: true, autoPlay: true, style: { width: '100%', height: 120, objectFit: 'cover', borderRadius: 8, display: 'block', marginBottom: 8 } })
                : h('img', { src: assetUrl('asset', a.name), alt: '', style: { width: '100%', height: 120, objectFit: 'cover', borderRadius: 8, display: 'block', marginBottom: 8 } }),
              h('div', { style: { fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 6 } }, a.name),
              h('div', { style: { fontSize: 10, color: T.muted, marginBottom: 8 } }, a.kind + ' · ' + fmtBytes(a.bytes) + (cur1 === a.name ? ' · 房间一在用' : '') + (cur2 === a.name ? ' · 房间二在用' : '')),
              h('div', { style: { ...row, gap: 5 } },
                h(Btn, { small: true, primary: cur1 === a.name, onClick: () => setWallpaper('room1', a.name) }, '房间一'),
                h(Btn, { small: true, primary: cur2 === a.name, onClick: () => setWallpaper('room2', a.name) }, '房间二'),
                h(Btn, { small: true, onClick: () => del(a.name) }, '删'))))),
      );
    }

    // ── 音乐页 ─────────────────────────────────────────────────────
    function MusicPage({ assets, boot, reload, show, bgm }) {
      const items = assets.filter((a) => a.kind === 'audio');
      const upload = async (files) => {
        for (const f of files) {
          const r = await uploadImage('asset', f);
          if (!r.ok) { show(r.error, 'error'); break; }
        }
        reload();
      };
      const setBgm = async (room, name) => {
        const r = await api('POST', '/config', { rooms: { [room]: { bgm: name } } });
        if (!r.ok) { show(r.error, 'error'); return; }
        show('已设为' + (room === 'room1' ? '房间一' : '房间二') + '的背景音乐。');
        reload();
      };
      const del = async (name) => {
        if (!window.confirm('删掉「' + name + '」？')) return;
        const r = await api('DELETE', '/delete?p=asset&name=' + encodeURIComponent(name));
        if (!r.ok) { show(r.error, 'error'); return; }
        reload();
      };
      const cur1 = String((boot.rooms.room1 || {}).bgm || '');
      const cur2 = String((boot.rooms.room2 || {}).bgm || '');

      return h('div', null,
        h('div', { style: { ...card, ...row, marginBottom: 14 } },
          h('label', { style: { ...btn(true), display: 'inline-block' } },
            '上传音乐',
            h('input', {
              type: 'file', accept: 'audio/*', multiple: true, style: { display: 'none' },
              onChange: (e) => { const fs = Array.from(e.target.files || []); if (fs.length) upload(fs); e.target.value = ''; },
            })),
          h('div', { style: { flex: 1 } }),
          bgm.state.playing ? h(Btn, { small: true, onClick: bgm.stop }, '■ 停：' + bgm.state.name) : h('div', { style: { fontSize: 11, color: T.muted } }, '没在放'),
          h('input', {
            type: 'range', min: 0, max: 1, step: 0.05, value: bgm.state.volume,
            onChange: (e) => bgm.setVolume(e.target.value), style: { width: 120 },
          })),
        items.length === 0
          ? h(Empty, { title: '还没有音乐', hint: '上传几首，选给房间当背景音乐。' })
          : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            items.map((a) => h('div', { key: a.name, style: { ...card, padding: 10, ...row } },
              h(Btn, {
                small: true, primary: true,
                onClick: () => (bgm.state.playing && bgm.state.name === a.name ? bgm.stop() : bgm.play(a.name)),
              }, (bgm.state.playing && bgm.state.name === a.name) ? '■' : '▶'),
              h('div', { style: { flex: 1, minWidth: 0 } },
                h('div', { style: { fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, a.name),
                h('div', { style: { fontSize: 10, color: T.muted } }, fmtBytes(a.bytes) + (cur1 === a.name ? ' · 房间一' : '') + (cur2 === a.name ? ' · 房间二' : ''))),
              h(Btn, { small: true, primary: cur1 === a.name, onClick: () => setBgm('room1', a.name) }, '房间一'),
              h(Btn, { small: true, primary: cur2 === a.name, onClick: () => setBgm('room2', a.name) }, '房间二'),
              h(Btn, { small: true, onClick: () => del(a.name) }, '删')))),
      );
    }

    // ── 模板页 ─────────────────────────────────────────────────────
    function TemplatesPage({ boot, reload, show }) {
      const [draft, setDraft] = useState({
        system: (boot.templates || {}).system || '',
        scene: (boot.templates || {}).scene || '',
        extract: (boot.templates || {}).extract || '',
        style: (boot.templates || {}).style || '',
      });
      const [busy, setBusy] = useState(false);
      const save = async () => {
        setBusy(true);
        const r = await api('POST', '/config', { templates: draft });
        setBusy(false);
        if (!r.ok) { show(r.error, 'error'); return; }
        show('模板已保存，下一次生成就用新的。');
        reload();
      };
      const reset = (k) => setDraft((d) => ({ ...d, [k]: '' }));
      const area = (k, rows) => h('textarea', {
        value: draft[k], onChange: (e) => setDraft((d) => ({ ...d, [k]: e.target.value })),
        rows, style: { ...input, resize: 'vertical', fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 12, lineHeight: 1.6 },
      });
      return h('div', null,
        h('div', { style: { fontSize: 12, color: T.muted, marginBottom: 12, lineHeight: 1.8 } },
          '留空 = 用内置默认。可用占位符：{name} {age} {gender} {personality} {appearance} {speechStyle} {behavior} {backstory} {relationship} {memories} {stickerLabels}；剧场模板用 {scene} {castBlock} {memoryBlock} {recent}；提炼模板用 {name} {transcript}。'),
        h(Field, { label: '对谈 · 系统提示词' }, area('system', 10)),
        h('div', { style: { ...row, marginBottom: 12 } }, h(Btn, { small: true, onClick: () => reset('system') }, '恢复默认')),
        h(Field, { label: '剧场 · 导演提示词' }, area('scene', 12)),
        h('div', { style: { ...row, marginBottom: 12 } }, h(Btn, { small: true, onClick: () => reset('scene') }, '恢复默认')),
        h(Field, { label: '记忆提炼 · 提示词' }, area('extract', 6)),
        h('div', { style: { ...row, marginBottom: 12 } }, h(Btn, { small: true, onClick: () => reset('extract') }, '恢复默认')),
        h(Field, { label: '文风（追加在两个模式的末尾）' }, area('style', 4)),
        h('div', { style: row, marginTop: 8 }, h(Btn, { primary: true, onClick: save, disabled: busy }, busy ? '保存中…' : '保存模板')));
    }

    // ── 接入页 ─────────────────────────────────────────────────────
    function ApiPage({ boot, reload, show }) {
      const llm = boot.llm || {};
      const [form, setForm] = useState({
        baseURL: llm.baseURL || 'https://api.deepseek.com/v1',
        model: llm.model || 'deepseek-chat',
        apiKey: '',
        apiKeyEnv: llm.apiKeyEnv || '',
        temperature: llm.temperature == null ? 0.9 : llm.temperature,
        maxTokens: llm.maxTokens || 900,
        timeoutMs: llm.timeoutMs || 120000,
        contextMessages: llm.contextMessages || 20,
      });
      const [busy, setBusy] = useState(false);
      const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

      const save = async () => {
        setBusy(true);
        const r = await api('POST', '/config', { llm: form });
        setBusy(false);
        if (!r.ok) { show(r.error, 'error'); return; }
        show('已保存。');
        reload();
      };
      const test = async () => {
        setBusy(true);
        const s = await api('POST', '/config', { llm: form });
        if (!s.ok) { setBusy(false); show(s.error, 'error'); return; }
        const r = await api('POST', '/llm/test', {});
        setBusy(false);
        if (!r.ok) { show(r.error, 'error'); return; }
        show('接通了：' + r.reply);
        reload();
      };

      return h('div', { style: { maxWidth: 640 } },
        h('div', { style: { ...card, marginBottom: 12 } },
          h(Field, { label: '接口地址（OpenAI 兼容）' }, h('input', { value: form.baseURL, onChange: set('baseURL'), style: input, placeholder: 'https://api.deepseek.com/v1' })),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 } },
            h(Field, { label: '模型名' }, h('input', { value: form.model, onChange: set('model'), style: input, placeholder: 'deepseek-chat' })),
            h(Field, { label: '超时（毫秒）' }, h('input', { type: 'number', value: form.timeoutMs, onChange: set('timeoutMs'), style: input })),
          ),
          h(Field, {
            label: 'API Key' + (llm.hasKey ? '（已保存，留空 = 不改）' : ''),
            hint: '明文存在本实例的 config.json 里（不加密），不回传页面；也可以只填下面的环境变量名。',
          }, h('input', { type: 'password', value: form.apiKey, onChange: set('apiKey'), style: input, placeholder: llm.hasKey ? '已保存（留空不改）' : 'sk-…' })),
          h(Field, {
            label: '或者：读环境变量名',
            hint: '直接填了 key 就用上面的；没填 key 时从这里取（例如 DEEPSEEK_API_KEY）。',
          }, h('input', { value: form.apiKeyEnv, onChange: set('apiKeyEnv'), style: input, placeholder: 'DEEPSEEK_API_KEY' })),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 } },
            h(Field, { label: '温度' }, h('input', { type: 'number', step: 0.05, min: 0, max: 2, value: form.temperature, onChange: set('temperature'), style: input })),
            h(Field, { label: '单次上限 tokens' }, h('input', { type: 'number', value: form.maxTokens, onChange: set('maxTokens'), style: input })),
            h(Field, { label: '带多少条历史' }, h('input', { type: 'number', value: form.contextMessages, onChange: set('contextMessages'), style: input })),
          ),
          h('div', { style: row },
            h(Btn, { primary: true, onClick: save, disabled: busy }, '保存'),
            h(Btn, { onClick: test, disabled: busy }, busy ? '测试中…' : '保存并测试'))),
        h('div', { style: { fontSize: 11, color: T.muted, lineHeight: 1.9 } },
          '· 这里只调用你填的地址；插件不经过 DSH 的模型通道，也不读 DSH 的凭据。',
          h('br'), '· 换模型/换服务商只改这一页，不用重装。',
          h('br'), '· 所有请求由本机直接发出，接口方能看到你发出的剧情文本和提示词。'),
      );
    }

    // ── 挂载 ───────────────────────────────────────────────────────
    return {
      inject: ['slots'],
      apply(ctx) {
        const slots = (typeof ctx.get === 'function' ? ctx.get('slots') : undefined) || ctx.slots;
        if (!slots) return;
        slots.inject('sidebar.panellist', () => slots.register(
          { name: 'sidebar.panellist', id: ID, order: 64, label: '夜笺' },
          () => h('span', {
            style: { display: 'contents' },
            onMouseDown: prewarmYebianDark,
            onClick: prewarmYebianDark,
            onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') prewarmYebianDark(); },
          }, h(Icon)),
        ));
        slots.inject('main', () => slots.register(
          { name: 'main', key: ID },
          () => h(Shell),
        ));
      },
    };
  },
});
