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

    function Icon() {
      return h('svg', { width: 22, height: 22, viewBox: '0 0 36 36', fill: 'none', xmlns: 'http://www.w3.org/2000/svg' },
        h('rect', { x: 5.5, y: 12.5, width: 25, height: 16, rx: 3.5, fill: '#3F4C8F' }),
        h('path', { d: 'M6.8 13.8L18 22.1L29.2 13.8', stroke: '#C9D2FF', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('mask', { id: 'yebianMoonCut' },
          h('rect', { width: 36, height: 36, fill: '#ffffff' }),
          h('circle', { cx: 29.4, cy: 6.2, r: 2.1, fill: '#000000' })),
        h('circle', { cx: 27.4, cy: 8.3, r: 3.4, fill: '#F2C879', mask: 'url(#yebianMoonCut)' }),
        h('circle', { cx: 9.2, cy: 25.2, r: 1.1, fill: '#F2C879' }),
      );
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
