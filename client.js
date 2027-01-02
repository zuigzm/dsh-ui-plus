window.__ModuleLoader__.load({
  id: 'dsh-ui-plus',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NAME = 'dsh-ui-plus';
    const STORAGE_KEY = `${NAME}:prefs:v1`;
    /* 发版时与 package.json 的 version 一起改：设置页底部会显示这两个值 */
    const VERSION = '0.3.0';
    const UPDATED = '2027-01-02';
    const DEFAULTS = {
      radiusDensity: true,
      invertNewSession: true,
      dimSessions: true,
      enabled: true,
      windowMemory: false,
      windowPosition: true,
      windowSize: true,
      windowMaximized: true,
      windowDisplay: true,
      hideLogo: false,
      winFont: false,
      softenDarkText: true,
      uiTransition: true,
      disableMenuBlur: true,
      sessionDot: false,
      hideRowButtons: true,
      sessionDelete: true,
      headerFade: true,
      compactHeader: true,
      compactAlwaysShow: false,
      navCollapse: true,
      matchComposerWidth: true,
      percentWidths: false,
      messageWidth: 80,
      composerWidth: 80,
      compactComposerNotices: true,
      optimizeStatsLayout: true,
      pluginUpdates: true,
      experimentalExecHost: true,
      showBalance: true,
      balanceThreshold: 3,
      balanceDecimals: 2,
      pointerNormalize: true,
      textSelectLimit: true,
      settingsWide: false,
    };

    const isZh = () => {
      const lang = (document.documentElement.getAttribute('lang') || navigator.language || '').toLowerCase();
      return lang.startsWith('zh');
    };
    const settingsLabel = () => isZh() ? 'UI增强' : 'UI Enhancements';

    const clampWidth = (value) => Number.isFinite(value)
      ? Math.max(60, Math.min(100, Math.round(value))) : 80;

    function readPrefs() {
      try {
        /* 新插件尚未保存设置时沿用旧版偏好，不覆盖旧版数据。 */
        const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('dsh-ui-alt:prefs:v1');
        const prefs = { ...DEFAULTS, ...JSON.parse(raw) };
        prefs.messageWidth = clampWidth(prefs.messageWidth);
        prefs.composerWidth = clampWidth(prefs.composerWidth);
        return prefs;
      } catch {
        return { ...DEFAULTS };
      }
    }

    function clearPrefsAttributes() {
      const { dataset } = document.documentElement;
      for (const key of Object.keys(dataset)) {
        if (key.startsWith('dcc')) delete dataset[key];
      }
      clearWidths();
    }

    function clearWidths() {
      const { style } = document.documentElement;
      style.removeProperty('--dcc-message-width');
      style.removeProperty('--dcc-message-scale');
      style.removeProperty('--dcc-input-scale');
    }

    function applyWidths(prefs) {
      const root = document.documentElement;
      root.dataset.dccPercentWidths = prefs.percentWidths ? 'on' : 'off';
      if (!prefs.percentWidths) return clearWidths();
      root.style.setProperty('--dcc-message-width', `${prefs.messageWidth}%`);
      root.style.setProperty('--dcc-message-scale', String(prefs.messageWidth / 100));
      const inputWidth = prefs.matchComposerWidth ? prefs.messageWidth : prefs.composerWidth;
      root.style.setProperty('--dcc-input-scale', String(inputWidth / 100));
    }

    function applyPrefs(prefs) {
      const root = document.documentElement;
      /* 总开关关掉时，把本插件写上去的所有属性全部摘掉：
         不受单独开关控制的那部分修复（标题栏去线、侧栏边距等）也一并失效。 */
      if (!prefs.enabled) {
        clearPrefsAttributes();
        root.dataset.dccEnabled = 'off';
        return;
      }
      root.dataset.dccEnabled = 'on';
      root.dataset.dccRadius = prefs.radiusDensity ? 'on' : 'off';
      root.dataset.dccNew = prefs.invertNewSession ? 'on' : 'off';
      root.dataset.dccDim = prefs.dimSessions ? 'on' : 'off';
      root.dataset.dccLogo = prefs.hideLogo ? 'hidden' : 'shown';
      root.dataset.dccDot = prefs.sessionDot ? 'on' : 'off';
      root.dataset.dccFont = prefs.winFont ? 'on' : 'off';
      root.dataset.dccSettingsWide = prefs.settingsWide ? 'on' : 'off';
      root.dataset.dccTextDim = prefs.softenDarkText ? 'on' : 'off';
      root.dataset.dccTransition = prefs.uiTransition ? 'on' : 'off';
      root.dataset.dccMenuBlur = prefs.disableMenuBlur ? 'on' : 'off';
      root.dataset.dccRowButtons = prefs.hideRowButtons ? 'on' : 'off';
      root.dataset.dccSessionDelete = prefs.sessionDelete ? 'on' : 'off';
      root.dataset.dccHeaderFade = prefs.headerFade ? 'on' : 'off';
      root.dataset.dccCompactHeader = prefs.compactHeader ? 'on' : 'off';
      root.dataset.dccAlwaysShow = prefs.compactAlwaysShow ? 'on' : 'off';
      root.dataset.dccCollapse = prefs.navCollapse ? 'on' : 'off';
      root.dataset.dccComposerWidth = prefs.matchComposerWidth ? 'on' : 'off';
      applyWidths(prefs);
      root.dataset.dccNotices = prefs.compactComposerNotices ? 'on' : 'off';
      root.dataset.dccStats = prefs.optimizeStatsLayout ? 'on' : 'off';
      root.dataset.dccUpdates = prefs.pluginUpdates ? 'on' : 'off';
      root.dataset.dccBalance = prefs.showBalance ? 'on' : 'off';
      root.dataset.dccPointer = prefs.pointerNormalize ? 'on' : 'off';
      root.dataset.dccSelect = prefs.textSelectLimit ? 'on' : 'off';
    }

    function savePrefs(prefs, widthsOnly = false) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      } catch {
        /* 存储不可用时只影响下次启动的持久化 */
      }
      if (widthsOnly && prefs.enabled) applyWidths(prefs);
      else applyPrefs(prefs);
    }

    const css = `
/* ============================================================
   dsh-ui-plus
   圆角收紧 + 紧凑 + 冷静，以及侧栏/新会话等针对性调整。
   所有效果由 html[data-dcc-*] 开关控制，设置页可逐项切换。
   ============================================================ */

/* ---------- Windows 默认正文字体 ---------- */
/* 只对 Windows 生效：宿主把 platform 写在 <html data-platform>，macOS 是 darwin。
   宿主把用户设置的字体写在这里同一个变量上，但写在 body 的内联样式里，
   内联优先级更高，所以下面故意不加 !important：
     - 设置里没填字体 → 本规则生效，Windows 用微软雅黑；
     - 设置里填了字体 → body 内联值赢，用户的字体原样生效。 */
html[data-dcc-font="on"][data-platform="win32"] body,
html[data-dcc-font="on"][data-platform="windows"] body,
html[data-dcc-font="on"][data-windows-titlebar] body {
  --dsh-font-family-text: "Microsoft YaHei", "微软雅黑", "PingFang SC", "Noto Sans SC", system-ui, sans-serif;
}

/* ---------- 设置页（始终可用） ---------- */
.dcc-page { display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 760px; }
.dcc-title { margin: 0; padding: 0 2px; font-size: 18px; line-height: 26px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.dcc-intro { margin: 0; padding: 0 2px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
.dcc-meta { margin: 0; padding: 2px 2px 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.dcc-group { display: flex; flex-direction: column; padding: 6px 20px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-layer-1); }
/* 分组标题统一降为次要色：它是分区标签，不该和设置项标题抢注意力 */
.dcc-group-title { padding: 14px 2px 4px; font-size: 13px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
/* 依赖项未开启时置灰 */
.dcc-row-disabled {
  opacity: .45;
  pointer-events: none;
}
.dcc-row { display: flex; align-items: center; gap: 16px; padding: 14px 2px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dcc-group-title + .dcc-row { border-top: none; }
/* 无组名的组（总开关那一块）没有标题，首行同样不该有分隔线 */
.dcc-group > .dcc-row:first-child { border-top: none; }
/* 启动遮罩：先盖住，等样式稳定后淡出。底色跟随深浅主题。
   这两个值不能依赖 --dsw-alias-bg-base：它在深色主题下仍是白的，
   所以这里直接按主题写死，和宿主两种模式的页面底色对齐。 */
.dcc-boot-cover {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #ffffff;
  opacity: 1;
  transition: opacity .3s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1));
  pointer-events: none;
}
body[data-ds-dark-theme] .dcc-boot-cover {
  background-color: #151517;
}
.dcc-boot-fish {
  width: 64px;
  height: auto;
  opacity: .3;
}
.dcc-boot-cover-out { opacity: 0; }
/* 纯告知行：无右侧控件，用列表承载多条说明 */
.dcc-row-info {
  align-items: flex-start;
}
.dcc-row-info .dcc-row-text {
  flex: 1;
}
/* 底部信息行：左边版本信息（可换行），右边重置按钮 */
.dcc-meta-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 2px 2px 0;
}
.dcc-meta-row .dcc-meta {
  padding: 0;
  white-space: pre-line;
}
.dcc-reset {
  flex: none;
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.dcc-reset:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
/* 重置确认弹窗：结构与底色对齐宿主的 Dialog（root / mask / dialog / content / footer） */
.dcc-modal {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: flex;
  align-items: center;
  justify-content: center;
}
.dcc-modal-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, .5);
}
.dcc-modal-card {
  position: relative;
  width: 360px;
  max-width: calc(100vw - 48px);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 16px 48px rgba(0, 0, 0, .35);
  /* 入场动画跟「为菜单和窗口添加动画」开关走：关掉时直接出现 */
  animation: dcc-plain-in .13s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1)) !important;
}
html[data-dcc-transition="off"] .dcc-modal-card {
  animation: none !important;
}
.dcc-modal-content {
  padding: 18px 20px 4px;
}
.dcc-modal-title {
  font-size: 15px;
  line-height: 22px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.dcc-modal-body {
  margin-top: 6px;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
  /* 文案里用 \n 分段，需要它才真的换行 */
  white-space: pre-line;
}
.dcc-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px 20px 18px;
}
.dcc-modal-btn {
  height: 30px;
  padding: 0 14px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.dcc-modal-btn:hover { background: var(--dsw-alias-interactive-bg-hover); }
/* 主操作：实底强调色，和宿主的主按钮一致 */
.dcc-modal-cta {
  border-color: transparent;
  background: var(--dsw-alias-label-primary);
  color: var(--dsw-alias-label-primary-foreground);
}
.dcc-modal-cta:hover {
  background: var(--dsw-alias-label-primary);
  opacity: .88;
}
html:not([data-dcc-updates="on"]) [data-dcc-update-all] { display: none !important; }
[data-plugin-toolbar] [data-dcc-update-all] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
  -webkit-app-region: no-drag;
}
[data-dcc-update-all] svg { flex: none; }
[data-dcc-update-all][aria-busy="true"] { opacity: .65; }
.dcc-update-dialog {
  padding: 0;
  width: min(560px, calc(100vw - 32px));
  max-height: 85vh;
  background: var(--dsw-alias-bg-layer-1, Canvas);
  color: var(--dsw-alias-label-primary, CanvasText);
  border: 1px solid var(--dsw-alias-border-l2, #8884);
  border-radius: var(--dsw-radius-lg, 12px);
  box-shadow: 0 12px 42px #0002;
}
.dcc-update-dialog::backdrop { background: rgb(0 0 0 / 38%); }
.dcc-update-dialog .dcc-modal-body { overflow-wrap: anywhere; max-height: 52vh; overflow: auto; user-select: text !important; }
.dcc-update-dialog .dcc-modal-actions { flex-wrap: wrap; }
.dcc-update-dialog .dcc-modal-btn { min-height: 30px; height: auto; }
/* 仅在本插件已提供删除入口的同一个菜单中隐藏旧版，避免两个相同操作。 */
html[data-dcc-session-delete="on"] [data-slot="sidebar.workspaces.session.menu.item"]:has([data-dcc-delete-session])
  > [data-plugin="@local/dsh-session-delete"] { display: none !important; }
.dcc-delete-fallback {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 10px;
  font: inherit; color: var(--dsw-alias-state-error-primary, #f72b2b); border: 0; background: transparent;
}
.dcc-delete-fallback:is(:hover, :focus-visible) { background: var(--dsw-alias-interactive-bg-hover); }
.dcc-delete-dialog { width: min(440px, calc(100vw - 32px)); }
.dcc-delete-dialog .dcc-delete-confirm { color: white; background: #c52a29; border-color: transparent; }
.dcc-delete-dialog .dcc-delete-confirm:hover { background: #ac1f1f; }
/* 破坏性操作：常态无底色、文字红；悬停补一层淡红 */
.dcc-modal-primary {
  border-color: transparent;
  background: transparent;
  color: var(--dsw-alias-state-error-primary, #e5484d);
}
.dcc-modal-primary:hover {
  background: color-mix(in oklab, var(--dsw-alias-state-error-primary, #e5484d) 14%, transparent);
}
.dcc-action {
  flex: none;
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.dcc-action:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dcc-window-controls { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 2px 12px; }
.dcc-window-controls .dcc-action:disabled { opacity: .45; }
.dcc-window-status { padding: 4px 2px 12px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.dcc-window-status[role="alert"] { color: var(--dsw-alias-state-warn-primary, #b57616); }
.dcc-env-status { display: flex; flex-direction: column; gap: 2px; padding: 0 2px 10px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
.dcc-env-status [role="alert"] { color: var(--dsw-alias-state-warn-primary, #b57616); }
/* 总开关关闭时，下面所有分组置灰且不可操作（第一个组是总开关本身，跳过） */
html[data-dcc-enabled="off"] .dcc-page .dcc-group:not(.dcc-primary) {
  opacity: .4;
  pointer-events: none;
}
.dcc-row-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.dcc-row-title { font-size: 15px; line-height: 22px; color: var(--dsw-alias-label-primary); }
.dcc-row-desc {
  white-space: pre-line; font-size: 12px; line-height: 17px; color: var(--dsw-alias-label-secondary); }
.dcc-switch { position: relative; display: inline-flex; width: 36px; height: 20px; flex: none; cursor: pointer; }
.dcc-input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
/* 宿主全站默认 corner-shape: superellipse(1.5)，999px 会被渲染成圆角矩形而不是胶囊。
   开关和滑块自己声明 round，形状不随「紧凑圆角与密度」开关变化。 */
.dcc-track { position: absolute; inset: 0; border-radius: 999px; corner-shape: round; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); transition: background .15s, border-color .15s; }
.dcc-thumb { position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; corner-shape: round; background: var(--dsw-alias-label-secondary); transition: transform .15s, background .15s; }
.dcc-input:checked + .dcc-track { border-color: transparent; background: var(--dsw-alias-label-primary); }
.dcc-input:checked + .dcc-track .dcc-thumb { transform: translateX(16px); background: var(--dsw-alias-label-primary-foreground); }
.dcc-input:focus-visible + .dcc-track { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }

/* 宽度滑杆保留完整刻度，灰色区段表示低于允许的最小宽度。 */
.dcc-width-row { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; }
.dcc-width-value { color: var(--dsw-alias-label-secondary); font-size: 13px; font-variant-numeric: tabular-nums; }
.dcc-width-scale { grid-column: 1 / -1; position: relative; padding-bottom: 16px; }
.dcc-width-range {
  display: block; width: 100%; height: 24px; margin: 0; padding: 0;
  appearance: none; background: transparent; border: 0; cursor: pointer;
  --dcc-accent: var(--dsw-alias-brand-primary, #4275ec);
  --dcc-track: linear-gradient(to right, var(--dsw-alias-border-l2, #e3e5ea) 60%,
    var(--dcc-accent) 60% var(--dcc-progress), var(--dsw-alias-border-l3, #c4cad5) var(--dcc-progress));
}
.dcc-width-range::-webkit-slider-runnable-track { height: 5px; border-radius: 4px; background: var(--dcc-track); }
.dcc-width-range::-moz-range-track { height: 5px; border-radius: 4px; background: var(--dcc-track); }
.dcc-width-range::-webkit-slider-thumb {
  appearance: none; width: 14px; height: 14px; margin-top: -4.5px; border-radius: 50%;
  background: var(--dcc-accent); border: 2px solid var(--dsw-alias-bg-layer-1, white); box-shadow: 0 0 0 1px var(--dcc-accent);
}
.dcc-width-range::-moz-range-thumb { background: var(--dcc-accent); border: 0; width: 14px; height: 14px; border-radius: 50%; }
.dcc-width-range:focus-visible { outline: 2px solid var(--dcc-accent); outline-offset: 2px; border-radius: 4px; }
.dcc-width-scale span { position: absolute; bottom: 0; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.dcc-width-scale span:first-of-type { left: 0; }
.dcc-width-scale span:nth-of-type(2) { left: 60%; transform: translateX(-50%); }
.dcc-width-scale span:last-of-type { right: 0; }

/* ---------- 圆角与密度 ---------- */
html[data-dcc-radius="on"] {
  --dsw-radius-xs: 2px !important;
  --dsw-radius-sm: 4px !important;
  --dsw-radius-md: 6px !important;
  --dsw-radius-lg: 8px !important;
  --dsw-radius-xl: 10px !important;
  --dsw-radius-panel: 12px !important;
  --dsw-corner-shape: round !important;
}
/* 0.3.0 起 CSS module 类名是 <hash>_<name>（如 YND1Ca_dialog），按类名 token
   匹配；元素带附加类时该 token 后面是空格，所以同时覆盖带空格的写法。 */
html[data-dcc-radius="on"] [class$="_dialog"],
html[data-dcc-radius="on"] [class*="_dialog "],
html[data-dcc-radius="on"] [class$="_menu"],
html[data-dcc-radius="on"] [class*="_menu "],
html[data-dcc-radius="on"] [class$="_card"],
html[data-dcc-radius="on"] [class*="_card "],
html[data-dcc-radius="on"] [class$="_panel"],
html[data-dcc-radius="on"] [class*="_panel "],
html[data-dcc-radius="on"] [class$="_modal"],
html[data-dcc-radius="on"] [class*="_modal "] {
  border-radius: var(--dsw-radius-lg) !important;
}
html[data-dcc-radius="on"][data-windows-titlebar] [class*="_frame"] {
  --dsh-windows-content-radius: 6px !important;
}
/* 选择题：选中项的序号用高亮反色（和勾选框一致） */
html[data-dcc-enabled="on"] [class*="_optionRow"][class*="_optionSelected"] [class*="_number"] {
  background-color: var(--dsw-alias-label-primary) !important;
  color: var(--dsw-alias-label-primary-foreground) !important;
  font-weight: 600 !important;
}
/* 悬停选项时序号数字更明显，但序号底色不变（选中项由上面的反色规则接管） */
html[data-dcc-enabled="on"] [class*="_optionRow"]:not([class*="_optionSelected"]):hover [class*="_number"] {
  color: var(--dsw-alias-label-primary) !important;
}

/* 发送按钮：圆形改为小圆角方形（与其它按钮一致），整体略小一点、留白更紧 */
html[data-dcc-radius="on"] [class*="_trailing"] > [class*="_primary"] {
  border-radius: var(--dsw-radius-md) !important;
  width: 32px !important;
  height: 32px !important;
  padding: 0 !important;
}
html[data-dcc-radius="on"] [class*="_trailing"] > [class*="_primary"] svg {
  width: 16px !important;
  height: 16px !important;
}
/* 输入框左下角的「+」：宿主是 999px 圆形，同样收成小圆角方形；
   底色也去掉，只在悬停时给出来（宿主的原始底色就是这一档）。 */
/* 输入框左下角「+」按钮的圆角与底色收尾已移除。
   _add 这个片段太泛滥：宿主的工具栏用的是 _addGroup / _addPrimary / _addMore，
   全都含 _add，逐个排除既啰嗦又容易漏（_addMore 就漏过一次）。
   这个按钮只是个小细节，不值得为它承担误伤工具栏的风险。

/* 主内容区左上角的大圆角（Windows 标题栏） */
html[data-dcc-radius="on"][data-windows-titlebar] [class*="_centerCol"] {
  border-radius: 6px 0 0 0 !important;
}
html[data-dcc-radius="on"] [class*="_composerStack"] { --dsh-composer-stack-gap: 4px !important; }
html[data-dcc-radius="on"] [class*="_panelRow"] { --dsh-sidebar-row-padding: 10px !important; }
html[data-dcc-radius="on"] body {
  --dsh-scrollbar-width: 4px !important;
  --dsw-shadow-lv1: 0 1px 2px rgba(0, 0, 0, .04) !important;
  --dsw-shadow-lv2: 0 2px 6px rgba(0, 0, 0, .05) !important;
  --dsw-shadow-lv3: 0 8px 24px rgba(0, 0, 0, .10) !important;
}
/* 0.3.0 的主题只在全局定义一次 --dsw-elevation-panel，悬停卡片等浮层直接
   消费这个变量，不再像旧版那样在 _preview / _media 元素上各自定义，所以压住
   body 即可；不要去写 body *，那会把失效范围放大到全文档。 */
html[data-dcc-radius="on"] body {
  --dsw-elevation-panel: var(--dsw-elevation-stroke), 0 2px 6px rgba(0, 0, 0, .04) !important;
}

/* ---------- 新会话按钮：作为导航行的一员，仅颜色不同 ---------- */
/* 原按钮在展开态隐藏（折叠窄栏时仍用它），由克隆行替代 */
html[data-dcc-new="on"] button[data-dcc-original] {
  display: none !important;
}
/* 原版按钮被隐藏后，它外面那层容器仍然占着高度，形成一块空白。
   用克隆行时把整层一并收掉；侧栏收窄到只剩图标时再放出来。 */
html[data-dcc-new="on"] div[class*="_newSessionRow"] {
  display: none !important;
}
html[data-dcc-new="on"]:has([data-sidebar-collapsed="true"]) div[class*="_newSessionRow"] {
  display: block !important;
}
/* 用克隆行时，宿主给滚动区留的 4px 上边距也没有意义了 */
html[data-dcc-new="on"] [class*="_scrollRegion"] {
  margin-top: 0 !important;
}
html[data-dcc-new="on"]:has([data-sidebar-collapsed="true"]) button[data-dcc-original] {
  display: flex !important;
}
html[data-dcc-new="on"]:has([data-sidebar-collapsed="true"]) [data-dcc-newrow-wrap] {
  display: none !important;
}
html[data-dcc-new="off"] [data-dcc-newrow-wrap] {
  display: none !important;
}
/* 原版新会话的图标是 14px，其它导航项是 16px。
   图标小、包裹层就窄，整行的图标和文字都跟着左移或右偏。
   最省事的办法就是把图标放大到 16px，尺寸和别的行完全一致。 */
html[data-dcc-new="on"] button[data-dcc-newrow] svg {
  width: 16px !important;
  height: 16px !important;
}
.dcc-newrow-glyph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.dcc-newrow-glyph svg {
  color: inherit;
}
.dcc-newrow-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: inherit;
  color: inherit;
}
/* 左右内边距加到 12px 后，Logo 行整体右移了 4px，这里抵消回原位 */
/* 显示 logo 时，给导航区留出与上方接近的下边距（同样只在折叠开启时） */
html[data-dcc-collapse="on"][data-dcc-logo="shown"] nav[class*="_panelList"] {
  margin-top: 4px;
}
/* 新会话按钮换成小尺寸后，Logo 上方会显得空，向下挪 2px 找回平衡 */
html[data-dcc-collapse="on"][data-dcc-new="on"] [class*="_logoRow"] {
  margin-top: 2px !important;
}
/* Logo 上下留白：高度略放大，底下留一点空隙，别贴着导航。
   只在「导航折叠」开启时生效——关掉后侧栏回到整块滚动，
   这圈额外留白就成了多余的空白，交给宿主原本的排布。 */
html[data-dcc-collapse="on"][data-dcc-logo="shown"] [class*="_logoRow"] {
  /* 左右内边距加到 12px 后 Logo 会右移 4px，这里抵消回原位 */
  margin-left: -4px !important;
  height: 32px !important;
  margin-bottom: 6px !important;
  padding-top: 2px !important;
  padding-bottom: 2px !important;
}


/* sticky 只在「导航折叠」开启时生效。
   那时 _panelList 不参与滚动（滚动收在 _listArea 里），这一行本来也不会跑掉，
   sticky 只是保险。折叠关闭时侧栏整块滚动，而这一行没有自己的背景
   （底色交给宿主的 _panelEntry），sticky 会让下方内容从它下面穿过去——
   那种情况下让它跟着滚，和宿主原版行为一致。 */
html[data-dcc-collapse="on"] [data-dcc-newrow-wrap] {
  position: sticky;
  top: 0;
  z-index: 3;
}

/* 侧栏滚动下放：整块滚动容器不再滚动，改成纵向布局；
   Logo / 面板列表 / 工作区标题全部固定，只有工作区列表自己滚。
   宽屏才有 data-sidebar-scrollport，收成细轨时这些规则不生效。 */
/* 这套固定布局只在「导航折叠」开启时生效；关掉后侧栏回到宿主原本的整块滚动。 */
html[data-dcc-collapse="on"] [data-sidebar-scrollport] {
  overflow: hidden !important;
  display: flex !important;
  flex-direction: column !important;
}
html[data-dcc-collapse="on"] [data-sidebar-scrollport] > nav[class*="_panelList"] {
  flex: none;
}
html[data-dcc-collapse="on"] [data-sidebar-scrollport] > [class*="_regionArea"] {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  /* 宿主 scrollArea 的右侧列比左侧少 2px，再补 4px 免得文字贴边 */
  padding-right: 4px;
}
/* 工作区标题保持不动，列表区成为唯一的滚动容器。
   宿主给 listArea 写的是 overflow-y:hidden，这里放开。 */
html[data-dcc-collapse="on"] [data-sidebar-scrollport] [class*="_listArea"] {
  overflow-y: auto !important;
  overflow-x: hidden !important;
  /* 底部留出与 footArea 等高的空白，滚到底时最后一项不会被底栏压住 */
  padding-bottom: 105px !important;
}

/* 导航折叠：收起时用 max-height 裁到前两项（新会话 + 插件），
   过渡曲线与工作区文件夹展开/收起一致。 */
html[data-dcc-nav] nav[class*="_panelList"] {
  overflow: hidden;
  transition: max-height .15s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1));
  /* 导航项之间放松一点，行与行不再挨得那么紧 */
  gap: 4px !important;
  margin-bottom: 4px !important;
}
html[data-dcc-nav="collapsed"] nav[class*="_panelList"] {
  max-height: var(--dcc-nav-collapsed-height, 70px);
}
html[data-dcc-nav="expanded"] nav[class*="_panelList"] {
  max-height: var(--dcc-nav-expanded-height, 1200px);
}
/* 整个侧栏的左右内边距：宿主根上用 --dsh-sidebar-inline-padding（默认 8px），
   调大它，导航、工作区、会话列表会一起内缩，不用逐类去改 padding。
   用 :has(nav) 限定成「包含面板列表的那个根」，避免误伤其他 _root。 */
html[data-dcc-collapse="on"] [class*="_root"]:has(nav[class*="_panelList"]) {
  --dsh-sidebar-inline-padding: 12px !important;
}
/* 右边缘再多留一点：宿主的 scrollArea 第三列是 inline-padding - 2px，
   扣掉滚动条后文字几乎贴边，这里给工作区区域补 4px。 */

/* 折叠箭头：整行可点，高亮只画在中间那一小块 */
.dcc-nav-toggle {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: calc(100% - 8px);
  margin: 0 4px;
  padding: 2px 0;
  border: 0;
  border-radius: var(--dsw-radius-md, 6px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: default;
  transition: color .15s;
}
.dcc-nav-toggle::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 26px;
  height: 20px;
  margin: -10px 0 0 -13px;
  border-radius: var(--dsw-radius-md, 6px);
  background: transparent;
  transition: background-color .15s;
  pointer-events: none;
}
.dcc-nav-toggle:hover {
  color: var(--dsw-alias-label-secondary);
}
.dcc-nav-toggle:hover::before {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dcc-nav-toggle svg {
  display: block;
  width: 14px;
  height: 14px;
  transition: transform .15s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1));
}
html[data-dcc-nav="collapsed"] .dcc-nav-toggle svg {
  transform: rotate(180deg);
}

/* 工作区与会话行之间再紧一点：行高是固定的 32px，没有独立的行间距，
   靠上下各 1px 的负外边距把相邻行拉近。分组之间也收一收。
   归到「减小圆角与间距」开关下，关掉就恢复宿主原始行距。 */
html[data-dcc-radius="on"] [class*="_sessionRow"],
html[data-dcc-radius="on"] [class*="_projectRow"] {
  margin-block: -1px !important;
}
html[data-dcc-radius="on"] [class*="_groupSection"] {
  margin-top: 2px !important;
}

/* 深色模式下正文不再用纯白：主文本压到 80%，次级文本同步压得更低，
   否则主文本一降，和次级文本反而贴在一起，层次就没了。 */
html[data-dcc-text-dim="on"] body[data-ds-dark-theme] {
  --dsw-alias-label-primary: rgba(255, 255, 255, .8) !important;
  --dsw-alias-label-secondary: rgba(255, 255, 255, .52) !important;
}

/* 关掉动画开关时，只掐掉「消失」这一段：宿主在 dismiss 阶段会做淡出，
   这里让它瞬间结束。菜单项的 hover 等其余过渡保持原样。 */
html[data-dcc-transition="off"] [data-menu-phase="dismiss"],
html[data-dcc-transition="off"] [data-menu-phase="dismiss"] * {
  transition: none !important;
  animation: none !important;
}

/* 禁用菜单的毛玻璃：宿主那层模糊聊胜于无，关掉之后弹层改用不透明底色，
   既省掉合成开销，也让动画期间不再需要额外的兜底背景。 */
html[data-dcc-menu-blur="on"] [data-menu-material],
html[data-dcc-menu-blur="on"] [data-menu-material] *,
html[data-dcc-menu-blur="on"] [role="dialog"],
html[data-dcc-menu-blur="on"] [role="listbox"],
html[data-dcc-menu-blur="on"] [role="menu"] {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
/* 模糊没了就得有实底，否则会透出后面的内容。
   上下文用量这类弹层不是 data-menu-material，用 role 兜住。 */
html[data-dcc-menu-blur="on"] [data-menu-material],
html[data-dcc-menu-blur="on"] [role="dialog"],
html[data-dcc-menu-blur="on"] [role="listbox"],
html[data-dcc-menu-blur="on"] [role="menu"] {
  background-color: var(--dsw-alias-bg-layer-1) !important;
}

/* 禁用模糊后弹层本身已是不透明底，动画就不该再去动 background-color——
   否则 keyframes 的 transparent 会盖掉实底，动画结束才回落，看起来就是闪一下。
   所以这套场景单独用一组不带背景色的关键帧。 */
@keyframes dcc-fade-out {
  from { opacity: 1; }
  to { opacity: 0; }
}
@keyframes dcc-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes dcc-plain-in {
  from {
    opacity: 0;
    transform: scale(.94);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes dcc-plain-out {
  from {
    opacity: 1;
    transform: none;
  }
  to {
    opacity: 0;
    transform: scale(.96);
  }
}

/* 兜底色：动画期间顶替失效的毛玻璃。各弹层的实际背景不一样，
   统一一个 token 会对不齐，所以按「浅色/深色 × 是否带毛玻璃」分档微调。 */
html[data-dcc-enabled="on"] body:not([data-ds-dark-theme]) {
  --dcc-menu-fallback: color-mix(in oklab, var(--dsw-alias-bg-layer-1) 88%, #000);
}
html[data-dcc-enabled="on"] body[data-ds-dark-theme] [data-menu-material] {
  --dcc-menu-fallback: color-mix(in oklab, var(--dsw-alias-bg-layer-1) 88%, #000);
}
html[data-dcc-enabled="on"] body[data-ds-dark-theme] :where([role="dialog"], [role="listbox"], [role="menu"]):not([data-menu-material]) {
  --dcc-menu-fallback: color-mix(in oklab, var(--dsw-alias-bg-layer-1) 82%, #fff);
}

/* 快照里的遮罩：
   ① 不要重播淡入——它是退场快照的一部分，应该跟着外层一起淡出。
      特异性必须压过下面那条入场规则，否则会重播淡入、闪出白底。
   ② 去掉 backdrop-filter。宿主遮罩靠它做模糊，但带 backdrop-filter 的元素
      在父级播 opacity 动画时，合成层会重新分配，中间闪一帧——
      退场那 200ms 看起来就是「暗层闪了一下」。
      快照本来就在整体淡出，模糊没有意义，去掉最干净。
   ③ 伪元素也要停。宿主的 Modal（退出登录、额度提示这些都用它）把压暗层
      画在遮罩的 ::after 上：
        ._mask_xxx { backdrop-filter: ... }
        ._mask_xxx::after { background: var(--dsw-alias-bg-mask-1);
                            animation: _modalEnter ... }
      只停遮罩本体的 animation，::after 仍会在克隆重新入树时从 0 重播淡入，
      叠加到外层的 dcc-fade-out 上，就是「渐隐到一半又变暗，然后再消失」。
      克隆只是 200ms 的退场快照，伪元素保持静止、跟着整层一起淡出即可。
   不要改定位——原遮罩只盖标题栏以下，铺满视口会盖住标题区。 */
html[data-dcc-transition="on"] [data-dcc-dialog-clone][data-dcc-dialog-clone] [class*="_mask"] {
  animation: none !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
}
html[data-dcc-transition="on"] [data-dcc-dialog-clone][data-dcc-dialog-clone] [class*="_mask"]::before,
html[data-dcc-transition="on"] [data-dcc-dialog-clone][data-dcc-dialog-clone] [class*="_mask"]::after {
  animation: none !important;
}

/* 压暗遮罩的入场：从透明淡到实，时长与退场的 dcc-fade-out 对齐。
   带 !important，避免被其他插件的通配符动效规则压平。

   _mask 这个类名在宿主的 6 个以上模块里都有（对话、附件、聊天…），
   只对「紧挨着 dialog 的那一个」生效——Modal 的结构是
   <div class=root><div class=mask/><div class=dialog/></div>，
   用相邻兄弟选择器锁定，别的 mask 不碰。 */
html[data-dcc-transition="on"] [class*="_mask"]:has(+ [role="dialog"]) {
  animation: dcc-fade-in .2s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1)) !important;
}

/* 菜单出现/消失：整体从点击处缩放。
   transform 会让同元素的 backdrop-filter 在动画期间失效，所以动画期间
   用一层近似底色的背景兜住，避免那 130ms 出现「透明」的观感。 */
html[data-dcc-transition="on"] [data-menu-material][data-menu-phase="enter"] {
  transform-origin: var(--dcc-menu-origin, 50% 50%);
  animation: dcc-menu-in .13s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1)) !important;
}
html[data-dcc-transition="on"] [data-menu-material][data-menu-phase="dismiss"] {
  transform-origin: var(--dcc-menu-origin, 50% 50%);
  animation: dcc-menu-out .12s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1)) forwards !important;
}
/* 子菜单、列表选择器这些没有 data-menu-phase 的弹出层，
   用 role 单独命中，套同一组入场动画。对话框单独处理：
   窗口从中心缩放，不跟随点击位置。 */
html[data-dcc-transition="on"] [role="menu"]:not([data-menu-phase]),
html[data-dcc-transition="on"] [role="listbox"]:not([data-menu-phase]) {
  transform-origin: var(--dcc-menu-origin, left center);
  animation: dcc-menu-in .13s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1)) !important;
}
html[data-dcc-transition="on"] [role="dialog"]:not([data-menu-phase]) {
  transform-origin: 50% 50%;
  animation: dcc-menu-in .13s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1)) !important;
}
/* animation 简写会把 name 重置回 dcc-menu-in，所以这条必须写在它之后 */
html[data-dcc-menu-blur="on"] [data-menu-material][data-menu-phase="enter"],
html[data-dcc-menu-blur="on"] [data-menu-material][data-menu-phase="dismiss"],
html[data-dcc-menu-blur="on"] [role="menu"]:not([data-menu-phase]),
html[data-dcc-menu-blur="on"] [role="listbox"]:not([data-menu-phase]),
html[data-dcc-menu-blur="on"] [role="dialog"]:not([data-menu-phase]) {
  animation-name: dcc-plain-in !important;
}
html[data-dcc-menu-blur="on"] [data-menu-material][data-menu-phase="dismiss"] {
  animation-name: dcc-plain-out !important;
}


@keyframes dcc-menu-in {
  /* 缩放幅度保持 6%：再大宿主按 rect 算子菜单位置就会偏出去 */
  from {
    opacity: 0;
    transform: scale(.94);
    background-color: var(--dcc-menu-fallback, var(--dsw-alias-bg-layer-1));
  }
  to {
    opacity: 1;
    /* 必须是 none 而不是 scale(1)：任何非 none 的 transform 都会创建包含块，
       position: fixed 的后代（子菜单）会改为相对它定位，长菜单因此错位。 */
    transform: none;
    background-color: var(--dcc-menu-fallback, var(--dsw-alias-bg-layer-1));
  }
}
@keyframes dcc-menu-out {
  from {
    opacity: 1;
    transform: none;
    background-color: var(--dcc-menu-fallback, var(--dsw-alias-bg-layer-1));
  }
  to {
    opacity: 0;
    transform: scale(.96);
    background-color: var(--dcc-menu-fallback, var(--dsw-alias-bg-layer-1));
  }
}


/* ---------- 工作区名称更明显，「展开其余」更淡 ---------- */
html[data-dcc-dim="on"] [class*="_projectRow"] [class*="_title"] {
  color: var(--dsw-alias-label-primary) !important;
  opacity: .7 !important;
}
html[data-dcc-dim="on"] [class*="_projectRow"]:hover [class*="_title"] {
  opacity: 1 !important;
}
/* 会话行前面的弱化小圆点（状态点为空/不可见时露出） */
html[data-dcc-dot="on"] [class*="_sessionRow"] {
  position: relative;
}
html[data-dcc-dot="on"] [class*="_sessionRow"]::before {
  content: "";
  position: absolute;
  left: calc(var(--dsh-sidebar-row-padding) - var(--dsh-sidebar-paint-inset) + var(--dsh-workspace-indent, 0px) + 8px - 5px);
  top: 50%;
  width: 4px;
  height: 4px;
  margin-top: -2px;
  border-radius: 50%;
  background: var(--dsw-alias-label-tertiary);
  opacity: .35;
  pointer-events: none;
}

/* slot 里已经有状态图标（运行中的加载圈、结束标记之类）时，
   不再画会话前圆点，避免两个标记并排叠在一起。 */
html[data-dcc-dot="on"] [class*="_sessionRow"]:has([class*="_slot"] svg)::before {
  display: none !important;
}
/* 与 archive-manager 的收藏星标共存：星标占用的正是同一个 16px 前导位置。
   星标在行悬停时总会出现（未收藏是空心、可点），已收藏则常驻，
   两种情况下都不再画自身的小圆点，避免与星标叠在一起。 */
/* 悬停规避只在「隐藏会话悬停多余按钮」关着时才需要——
   那个开关打开后，未收藏的星标根本不会出现，圆点不必让位。
   已收藏的星标是常驻的，所以这一条不受开关影响。 */
html[data-dcc-dot="on"][data-dcc-row-buttons="off"] [class*="_sessionRow"]:hover:has(.dsham_starSlot)::before,
html[data-dcc-dot="on"] [class*="_sessionRow"]:has(.dsham_starSlot[data-favorited="true"])::before {
  display: none;
}
/* 收藏星标是绝对定位（left: 8px），要左移 1px 必须写 7px——
   直接写 left: -1px 会替换掉原来的基准，把它甩到行外。 */
html[data-dcc-radius="on"] [class*="_sessionRow"] .dsham_starSlot {
  left: 7px !important;
}

/* 悬停时才出现的收藏按钮（未收藏的空心星）跟着「隐藏会话悬停多余按钮」一起隐藏，
   已收藏的实心星保持显示——那是用户自己点亮的状态，不应该藏起来。 */
html[data-dcc-row-buttons="on"] [class*="_sessionRow"] .dsham_starSlot:not([data-favorited="true"]) {
  display: none !important;
}
/* 工作区行和会话行左侧的图标统一左移 2px。
   宿主用 padding-inline-start + gap 排列行内图标，所以调行的起始内边距
   就能一次对齐这一列——文件夹、圆点、加载圈、星标、第三方插件加的图标
   全都跟着走，不用逐个类名去点。 */
html[data-dcc-radius="on"] [class*="_projectRow"],
html[data-dcc-radius="on"] [class*="_sessionRow"] {
  padding-inline-start: calc(
    var(--dsh-sidebar-row-padding) - var(--dsh-sidebar-paint-inset)
    + var(--dsh-workspace-indent, 0px) - 2px
  ) !important;
}

/* 「展开其余 N 个会话 / 收起」比工作区标题更淡 */
html[data-dcc-dim="on"] [class*="_sessionOverflowButton"] {
  color: var(--dsw-alias-label-tertiary) !important;
  opacity: .6 !important;
}
html[data-dcc-dim="on"] [class*="_sessionOverflowButton"]:hover {
  opacity: .9 !important;
}

/* 工作区行左侧的图标统一尺寸和位置，跟着「减小圆角与间距」走。
   宿主的文件夹图标是 16px，行高 32px，缩到 14px 后与 13px 的标题更协调。
   其他插件在这个位置放的图标（自定义 svg、img、字符等）也一并按同一套
   尺寸和偏移处理，保证整列左边缘对齐。 */
/* 宿主的工作区行图标容器叫 folderActive（Rows.module.css），
   [class*="_folder"] 能匹配到它。_leading 在别的模块里有，但
   Rows.module.css 里没有，写成 _projectRow ._leading 是条空规则，已删。 */
html[data-dcc-radius="on"] [class*="_projectRow"] [class*="_folder"] svg,
html[data-dcc-radius="on"] [class*="_projectRow"] [class*="_folder"] img {
  width: 14px !important;
  height: 14px !important;
  /* 上移 1px 与文字基线对齐 */
  position: relative !important;
  top: -1px !important;
  /* 非正方形图标按比例缩，不拉伸 */
  object-fit: contain !important;
}

/* ---------- 工作区行：悬停时不换成展开箭头，保持文件夹图标 ---------- */
/* 宿主默认：hover 时 .chevron 显示、.folder 隐藏（Rows.module.css）。这里反着压回去。 */
html[data-dcc-enabled="on"] [class*="_projectRow"]:hover [class*="_folder"] {
  display: inline-flex !important;
}
html[data-dcc-enabled="on"] [class*="_projectRow"]:hover [class*="_chevron"] {
  display: none !important;
}

/* ---------- 工作区：标题与会话都小一号，并同步收一点行高 ----------
   归在「紧凑圆角与密度」开关下：密度本来就是一整套，字号不再单独开一项。 */
/* 「工作区」分组标题：更小、更弱，并与下方项目行左对齐。
   _sectionHeader 在宿主的任务页、模型设置页也用了同一个名字，
   限定在侧栏的滚动区域内，避免误伤那两处。 */
html[data-dcc-radius="on"] [data-sidebar-scrollport] [class*="_sectionHeader"] {
  height: 30px !important;
  margin-bottom: 2px !important;
}
html[data-dcc-radius="on"] [class*="_sectionHeader"] [class*="_sectionLabel"]:not([class*="_sectionLabelHidden"]) {
  font-size: 13px;
  left: -2px;
  opacity: .72;
  color: var(--dsw-alias-label-tertiary);
}
html[data-dcc-radius="on"] [class*="_projectRow"] [class*="_title"],
html[data-dcc-radius="on"] [class*="_sessionRow"] [class*="_title"] {
  font-size: 13px !important;
  line-height: 18px !important;
}
html[data-dcc-radius="on"] [class*="_projectRow"] {
  height: 32px !important;
}
html[data-dcc-radius="on"] [class*="_sessionRow"] {
  height: 30px !important;
}
/* 左下角账户区：整体压矮一点 */
html[data-dcc-radius="on"] [class*="_trigger"][data-signed-out="false"]:not([data-collapsed="true"]) {
  height: 38px !important;
  padding-top: 4px !important;
  padding-bottom: 4px !important;
  gap: 6px !important;
  font-size: 13px !important;
}
html[data-dcc-radius="on"] [class*="_trigger"][data-signed-out="false"] [class*="_avatar"] {
  width: 22px !important;
  height: 22px !important;
}

/* ---------- 工作区 / 会话行的悬停提示卡片 ---------- */
/* 隐藏规则在上面的 [style*="--dsh-hover-preview-fade"] 处，
   那条用宿主自带的 CSS 变量定位，比类名稳定——
   宿主 HoverCard 的哈希（bgejw）会随构建变化，写死迟早失效。 */

/* ---------- 会话行悬停按钮 ---------- */
/* 悬停时行尾会冒出一排按钮：「…」菜单在 rowActions 里，其余（宿主归档、以及各插件
   塞进 rowQuickActions 的按钮）紧跟在后面。DOM 上它们只有同一个 iconButton 类，
   分不出谁是谁，所以保留哪几个由脚本按 data-context-menu-trigger / aria-label 判定，
   再打上 data-dcc-hidden，这里只负责隐藏。 */
html[data-dcc-row-buttons="on"] [class*="_sessionRow"] [class*="_rowActions"] button[data-dcc-hidden] {
  display: none !important;
}
/* 兜底：不等脚本标记，按按钮身份直接隐藏。
   悬停行时「菜单」和「置顶」保留，其余立刻不可见——
   脚本晚一拍也不会先闪出一排按钮。 */
html[data-dcc-row-buttons="on"] [class*="_sessionRow"]:hover [class*="_rowActions"] button:not([data-context-menu-trigger]):not([aria-label*="置顶"]):not([aria-label*="pin" i]):not([aria-label*="取消置顶"]):not([aria-label*="unpin" i]) {
  display: none !important;
}

/* ---------- 会话标题栏紧凑化：标签行并入顶部工具区 ---------- */
/* 注意不能 display:none：宿主按标签行的 clientWidth 计算「能显示几个视图」，
   宽度变 0 会只剩一个「对话」。所以这里只把高度压到 0（不占布局），
   宽度和可见性照旧，量出来的数量才是对的。 */
html[data-dcc-compact-header="on"] div:has(> [data-conversation-tabs]) {
  height: 0 !important;
  min-height: 0 !important;
  max-height: 0 !important;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  margin-top: 0 !important;
  margin-bottom: 0 !important;
  border: 0 !important;
  overflow: hidden !important;
  visibility: hidden;
  pointer-events: none !important;
}
/* 标签行虽然高度归零，但它还在 DOM 里，宿主的 :has(._tabs) 依然成立，
   标题栏会死守 min-height:76px。这里直接按「没有标签行」的形态压平。 */
html[data-dcc-compact-header="on"] [class*="_header"]:has([data-conversation-tabs]) {
  min-height: 0 !important;
  padding-bottom: 10px !important;
}
/* 会话标题栏底部：始终去掉硬分割线，改用内容顶部的 mask 渐隐。
   这一条不受「会话标题栏紧凑化」开关控制——用户关掉「轨迹」后标题栏本来就矮，
   没有标签行可压，但那根线依然不该出现。用 headerUtilities 而不是 tabs 定位，
   保证两种形态（有/无标签行）都能命中。 */
/* 标题栏去掉硬分割线，改用内容顶部的柔边过渡 */
html[data-dcc-enabled="on"][data-dcc-header-fade="on"] [class*="_header"]:has([class*="_headerUtilities"]) {
  border-bottom: none !important;
}
/* 顶部柔边只给「对话」用：轨迹视图整块都是界面，渐隐会吃掉它自己的表头。
   轨道上没有 data-view 之类的标记，只能借标签页的选中态判断——
   第一个 tab 就是「对话」，它 aria-selected 时才挂 mask。 */
html[data-dcc-enabled="on"][data-dcc-header-fade="on"]:has([data-conversation-tabs] [role="tab"]:first-child[aria-selected="true"]) [data-conversation-scroll] {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 20px);
  mask-image: linear-gradient(to bottom, transparent 0, #000 20px);
}
/* 宿主自带的「更多」按钮：只在紧凑化开启时隐藏——那时标签行被本插件的
   下拉按钮取代，宿主这个按钮用不上。紧凑化关闭时标签行是原版的，
   这个按钮必须留着，否则视图被裁掉后无法访问。 */
/* 限定在会话标题栏内：_viewsMoreAnchor 是宿主标签行专用的类，
   但同一套渲染也可能被别处复用，加上 :has 限定确保只作用于有标签行的标题栏。 */
html[data-dcc-enabled="on"][data-dcc-compact-header="on"] [class*="_header"]:has([data-conversation-tabs]) [class*="_viewsMoreAnchor"] {
  display: none !important;
}
/* 开关关掉时，自绘的分段控件不出现，标签行恢复原样 */
html[data-dcc-compact-header="off"] .dcc-segmented {
  display: none !important;
}
/* 视图控件：一个普通的下拉按钮（当前视图名 + 箭头），点整块展开菜单。 */
.dcc-segmented {
  box-sizing: border-box;
  display: inline-flex;
  align-items: stretch;
  height: 24px;
  flex: none;
  margin-right: 2px;
  opacity: 0;
  transition: opacity .2s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1));
}
/* 悬停整个标题栏区域时浮现；鼠标直接落在控件上也保持可见 */
[class*="_header"]:hover .dcc-segmented,
.dcc-segmented:hover,
.dcc-segmented:focus-within {
  opacity: 1;
}
/* 不在「对话」视图时，控件常驻显示当前视图名 */
/* 开关打开时，对话视图下也不再自动隐藏 */
html[data-dcc-always-show="on"] .dcc-segmented {
  opacity: 1;
}
.dcc-segmented[data-pinned="true"] {
  opacity: 1;
}
.dcc-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  /* 左边多给 2px：右侧有箭头撑着，等宽内边距会让左边缘显得更挤 */
  padding: 0 6px 0 8px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  /* 行高不能是 1：中文字体的下方部分会超出行盒，被 label 的
     overflow: hidden 裁掉一截。留一点余量。 */
  line-height: 1.35;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .12s, color .12s;
}
.dcc-trigger:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.dcc-trigger[data-open="true"] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.dcc-trigger-label {
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcc-trigger-arrow {
  display: block;
  width: 12px;
  height: 12px;
  flex: none;
  transition: transform .15s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1));
}
.dcc-trigger[data-open="true"] .dcc-trigger-arrow {
  transform: rotate(180deg);
}

/* 溢出菜单：对齐宿主菜单的尺寸与层级（圆角 12、内距 6、项高 32、项圆角 8） */
/* 会话正文渐显：切换会话后，正文列和轮次标记一起淡入。
   由脚本在加载提示消失后重播——容器本身不重建，单靠 CSS 动画只播一次。
   归在「优化加载界面」里，属始终开启项，不受动画开关控制。 */
html[data-dcc-enabled="on"] [data-dcc-fade-in] {
  animation: dcc-content-in .26s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1));
}
@keyframes dcc-content-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* ===== BOOT-HINT: 宿主加载页适配（高耦合，见 installBootHint 的注释）=====
   只藏旋转圈。hint 居中和 HARNESS 隐藏必须在同一帧完成，放在脚本里做。
   宿主加载页若改版，整块删掉即可，不影响其它样式。 */
/* 脚本处理完之前先整体不可见：宿主第一帧渲染的是原始布局，
   如果直接可见会露出一瞬的 HARNESS + Loading 并排。空一帧比错一帧好。
   处理完由脚本打上 data-dcc-boot-ready，恢复正常显示。 */
html[data-dcc-enabled="on"] [data-dsh-boot]:not([data-dcc-boot-ready]) {
  visibility: hidden;
}
/* 兜底：万一脚本没跑（插件未加载等），两秒后无论如何都显示出来，
   避免加载页永久不可见。 */
html[data-dcc-enabled="on"] [data-dsh-boot] {
  animation: dcc-boot-reveal 0s linear 2s forwards;
}
@keyframes dcc-boot-reveal {
  to { visibility: visible; }
}
html[data-dcc-enabled="on"] [data-dsh-boot] [data-dsh-boot-spinner],
html[data-dcc-enabled="on"] [data-dsh-boot] [class*="_spinner"] {
  display: none !important;
}
/* 加载页的提示也改成纵向：鲸鱼在上、文字在下，和会话页的观感一致。
   宿主的原始排布是横向的，去掉 HARNESS 之后如果不改方向，
   鲸鱼会和文字并排站着。 */
html[data-dcc-enabled="on"] [data-dsh-boot] [class*="_hint"] {
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  gap: 10px !important;
  margin: 0 !important;
  white-space: nowrap !important;
}
/* ===== BOOT-HINT END ===== */

/* 会话切换时的「载入历史」提示：挪到正文中心，鲸鱼在上、文字在下。
   文字内容由宿主写入，这里只改排版，不替换文案。

   _hint 这个类名在宿主的其它地方也复用（内置插件的详情页就有一处），
   所以这里用白名单限定，只处理两个容器内的：
     · [data-conversation-scroll]  会话正文区
     · [data-dsh-boot]             宿主加载页（那条在 BOOT-HINT 段里单独处理）
   其它位置的 _hint 一律不碰。 */
html[data-dcc-enabled="on"] [data-conversation-scroll] [class*="_hint"] {
  position: fixed !important;
  /* left/top 由脚本按正文区域的中心算出来写上去 */
  transform: translate(-50%, -50%) !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  gap: 10px !important;
  margin: 0 !important;
  color: var(--dsw-alias-label-tertiary) !important;
  font-size: 13px !important;
  white-space: nowrap !important;
  pointer-events: none !important;
}
html[data-dcc-enabled="on"] [data-conversation-scroll] [data-dcc-hint-fish],
html[data-dcc-enabled="on"] [data-dsh-boot] [data-dcc-hint-fish] {
  width: 56px;
  height: auto;
  opacity: .32;
  flex: none;
}


/* 追加到宿主菜单末尾的「重载前端界面」：外观对齐宿主自己的菜单项，
   高度、内边距、字号都按它的规格来。 */
.dcc-menu-extra {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.dcc-menu-extra:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dcc-menu-extra > span {
  /* 图标左移后文字跟着走一点，和宿主菜单项的文字左边缘对齐 */
  position: relative;
  left: -2px;
}
.dcc-menu-extra-icon {
  display: block;
  width: 16px;
  height: 16px;
  flex: none;
  /* 和宿主菜单项的图标左边缘对齐（宿主的图标比 16px 小的会儿再偏一点） */
  position: relative;
  left: -2px;
}

.dcc-seg-menu {
  position: fixed;
  z-index: 2147483000;
  min-width: 140px;
  padding: 6px;
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow:
    0 0 0 1px var(--dsw-alias-border-l2),
    0 10px 32px rgba(0, 0, 0, .24);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dcc-seg-menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 32px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.dcc-seg-menu-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dcc-seg-menu-check {
  flex: none;
  width: 14px;
  height: 14px;
  opacity: 0;
  color: var(--dsw-alias-state-business-primary);
}
.dcc-seg-menu-check::before {
  content: '';
  display: block;
  width: 100%;
  height: 100%;
  background-color: currentColor;
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3 8.5 6.2 11.7 13 4.9' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3 8.5 6.2 11.7 13 4.9' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  -webkit-mask-size: contain;
  mask-size: contain;
}
.dcc-seg-menu-item[data-active="true"] .dcc-seg-menu-check {
  opacity: 1;
}
.dcc-seg-menu-item[data-active="true"] {
  color: var(--dsw-alias-state-business-primary);
  font-weight: 500;
}
.dcc-seg-menu-item:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}

/* ---------- 输入框上方：保留目标编辑器和 WSL 原有警告、操作 ---------- */
html[data-dcc-notices="on"] [data-goal-bar] { container: dcc-goal / inline-size; }
html[data-dcc-notices="on"] [data-goal-bar] > [class*="_bar"]:not([class*="_editBar"]) {
  height: auto;
  min-height: 32px;
  padding-block: 2px;
  gap: 6px;
}
html[data-dcc-notices="on"] [data-goal-bar] > :not([class*="_editBar"]) > [class*="_actions"] { gap: 2px; }
@container dcc-goal (max-width: 270px) {
  html[data-dcc-notices="on"] [data-goal-bar] > [class*="_bar"]:not([class*="_editBar"]) {
    flex-wrap: wrap;
    row-gap: 0;
  }
  [data-goal-bar] [class*="_objective"] { order: 1; flex-basis: 100%; }
  [data-goal-bar] [class*="_actions"] { margin-inline-start: auto; }
}
/* WSL 插件使用内联样式。限定插槽和插件，避免改到其它 status 提示。 */
html[data-dcc-notices="on"] [data-slot="conversation.input.dock"] > [data-plugin="dsh-plugin-wsl-env"] > [role="status"] {
  padding: 4px 10px !important;
  gap: 4px 10px !important;
  flex-wrap: wrap;
}
html[data-dcc-notices="on"] [data-slot="conversation.input.dock"] > [data-plugin="dsh-plugin-wsl-env"] > [role="status"] > :first-child {
  flex: 1 1 14rem !important;
  flex-flow: row wrap !important;
  align-items: baseline;
  gap: 2px 10px !important;
  overflow-wrap: anywhere;
}
html[data-dcc-notices="on"] [data-slot="conversation.input.dock"] > [data-plugin="dsh-plugin-wsl-env"] > [role="status"] > :last-child {
  margin-inline-start: auto;
  max-width: 100%;
}

/* 百分比相对于当前会话扣除边距后的可用宽度。只调整顶层消息列，
   避免嵌套的工具过程也按比例再次缩小。 */
html[data-dcc-percent-widths="on"] [data-conversation-scroll] [data-chat-flow][class*="_column"] {
  max-width: var(--dcc-message-width);
}
/* 回到底部和轮次导航位于正文的内边距外，按实际正文宽度计算可用边距。 */
html[data-dcc-percent-widths="on"] [data-conversation-scroll] :is(
  [class*="_toBottomSlot"], [class*="_slot"]:has(> nav):has(+ [data-chat-aside])
) {
  --dsh-chat-content-width: calc((100% - 2 * var(--dsh-composer-side-clearance, 16px) - 32px) * var(--dcc-message-scale));
}

/* 让输入卡片和上方各面板共用同一层留白。百分比只在这一层内计算一次，
   保留宿主在分屏中使用的 min() 宽度，避开新会话欢迎页。 */
html[data-dcc-enabled="on"] [data-conversation-region="composer"] [class*="_composerStack"]:not([class*="_composerHero"]) {
  padding-inline: var(--dsh-composer-side-clearance, 16px);
  --dcc-composer-limit: var(--dsh-composer-card-max-width, 100%);
}
html:is([data-dcc-composer-width="on"], [data-dcc-percent-widths="on"])
  [data-conversation-region="composer"] [class*="_composerStack"]:not([class*="_composerHero"]) {
  padding-inline: calc(var(--dsh-composer-side-clearance, 16px) + 16px);
  --dcc-composer-limit: var(--dsh-chat-content-width, 100%);
}
html[data-dcc-percent-widths="on"] [data-conversation-region="composer"] [class*="_composerStack"]:not([class*="_composerHero"]) {
  --dcc-composer-limit: calc(100% * var(--dcc-input-scale));
}
html[data-dcc-enabled="on"] [data-conversation-region="composer"]
  [class*="_composerStack"]:not([class*="_composerHero"]) :has(> [data-composer-card]) {
  padding-inline: 0;
  --dsh-composer-card-max-width: var(--dcc-composer-limit);
}
html[data-dcc-enabled="on"] [data-conversation-region="composer"] [role="status"]:has(~ [data-composer-card]) {
  box-sizing: border-box;
}
/* 任务、队列和 WSL 在外层限宽，目标、工作树和时间线还会在内层限宽。
   只重设这些面板的宿主变量，避免队列左右再各缩进一次。 */
html[data-dcc-enabled="on"] [data-conversation-region="composer"]
  [class*="_composerStack"]:not([class*="_composerHero"]) [data-slot="conversation.input.dock"]
  :is([data-testid="todo-panel"], [data-queue-dock], [data-goal-bar], [data-forge-creation],
      [data-forge-missing], .timeline-dock, [data-plugin="dsh-plugin-wsl-env"] > [role="status"]) {
  --dsh-composer-side-clearance: 0px;
  --dsh-composer-dock-inset: 0px;
  --dsh-composer-card-max-width: 100%;
  max-width: var(--dcc-composer-limit) !important;
}
/* 审批、提问等交互卡片会临时替代输入框，宿主已经为它们设置了相同的两侧留白。 */
html[data-dcc-percent-widths="on"] [data-conversation-region="composer"]
  :is([data-approval-key], [data-question-key], [data-plan-review-key], [data-cua-first-use]) > [class*="_card"] {
  box-sizing: border-box;
  max-width: calc(100% * var(--dcc-input-scale));
}

/* DSH 0.4 在 dock 上重置了两项宽度变量。提前在卡片和 dock 的共同父级
   解析宽度，保留窄栏的百分比上限，不改变宿主对子元素的变量隔离。 */
html[data-dcc-stats="on"] :has(> [data-composer-dock]) {
  --dcc-dock-width: var(--dsh-composer-card-max-width, calc(var(--dsh-chat-content-width, 100%) + 32px));
}
html[data-dcc-stats="on"] [data-composer-dock] {
  container: dcc-stats / inline-size;
  box-sizing: border-box !important;
  width: 100% !important;
  max-width: var(--dcc-dock-width, 100%) !important;
  padding-inline: var(--dsh-composer-dock-inset, 8px);
  margin-inline: auto !important;
  justify-content: flex-start !important;
  flex-wrap: wrap;
  gap: 2px 8px;
}
html[data-dcc-stats="on"] [data-composer-dock] [data-composer-stat] { max-width: 100%; }
html[data-dcc-stats="on"] [data-composer-dock] > [class*="_root"]:has(button[aria-haspopup="dialog"]) {
  margin-inline-start: auto !important;
}
/* 按实际会话栏宽度调整，兼容分屏和右侧面板。 */
@container dcc-stats (max-width: 500px) {
  [data-composer-dock] [data-composer-stat="activity"],
  [data-composer-dock] > [class*="_root"]:has(button[aria-haspopup="dialog"]) {
    order: -1;
  }
  html[data-dcc-stats="on"] [data-composer-dock]:has(> [class*="_root"] button[aria-haspopup="dialog"]) [data-composer-stat="activity"] {
    flex-basis: calc(100% - 76px);
    max-width: calc(100% - 76px);
  }
  [data-composer-dock] .dcc-balance { margin-inline-start: auto; }
}

/* 余额作为独立插槽项参与换行，不依赖统计项的数量和排列顺序。 */
.dcc-balance { display: none; }
html[data-dcc-balance="on"] .dcc-balance {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  padding: 1px 8px;
  box-sizing: border-box;
  max-width: 100%;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-tertiary);
  overflow-wrap: anywhere;
}
html[data-dcc-stats="off"] [data-composer-dock]:has(.dcc-balance) { flex-wrap: wrap; }
.dcc-balance svg { flex: none; }
.dcc-balance [data-low="true"] {
  color: var(--dsw-alias-state-error-primary);
}
/* 设置页的数值输入框 */
.dcc-number {
  width: 72px;
  flex: none;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm, 4px);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  text-align: right;
}
.dcc-number:focus {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}
/* 设置页的下拉选择框 */
.dcc-select {
  flex: none;
  padding: 4px 6px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm, 4px);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  cursor: default;
}
.dcc-select:focus {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 1px;
}

/* ---------- 指针样式规范化 ---------- */
/* 桌面软件的惯例：只有可跳转的东西才给手形。Web UI 常把「可点击」和「可跳转」
   混为一谈，这里统一压回箭头，再单独放行链接和文本输入区。 */
/* 用 auto 而不是 default：auto 会按元素类型给浏览器默认光标，
   文本区仍是 I 型、输入框仍是文本光标；default 会把这些也压成箭头。 */
html[data-dcc-pointer="on"] *,
html[data-dcc-pointer="on"] *::before,
html[data-dcc-pointer="on"] *::after {
  cursor: auto !important;
}
/* 跳转性元素保留手形 */
html[data-dcc-pointer="on"] a[href],
html[data-dcc-pointer="on"] [role="link"],
html[data-dcc-pointer="on"] [data-href] {
  cursor: pointer !important;
}
/* 「本轮改动」卡片：表头和文件行都是跳转性的（在侧边栏打开预览），
   整张卡片放行手形——只写 button 会漏掉行内的 path / counts 等子元素 */
html[data-dcc-pointer="on"] [data-changed-files="true"],
html[data-dcc-pointer="on"] [data-changed-files="true"] * {
  cursor: pointer !important;
}
/* 左上角的品牌 Logo 是可点击的（跳转官网），保留手形 */
html[data-dcc-pointer="on"] [class*="_brand"],
html[data-dcc-pointer="on"] [class*="_brand"] *,
html[data-dcc-pointer="on"] [class*="_logoRow"],
html[data-dcc-pointer="on"] [class*="_logoRow"] *,
html[data-dcc-pointer="on"] [class*="_railMark"],
html[data-dcc-pointer="on"] [class*="_railMark"] * {
  cursor: pointer !important;
}
/* 输入区保留文本光标 */
html[data-dcc-pointer="on"] input,
html[data-dcc-pointer="on"] textarea,
html[data-dcc-pointer="on"] [contenteditable="true"] {
  cursor: text !important;
}
/* 拖拽手柄保留横向缩放光标：侧栏宽度（_handle）与聊天页边距（_widthHandle） */
html[data-dcc-pointer="on"] [class*="_handle"],
html[data-dcc-pointer="on"] [class*="_widthHandle"] {
  cursor: col-resize !important;
}
/* 禁用态保留「禁止」提示，比默认箭头更清楚 */
html[data-dcc-pointer="on"] :disabled,
html[data-dcc-pointer="on"] [aria-disabled="true"] {
  cursor: not-allowed !important;
}

/* ---------- 文字可选范围 ---------- */
/* 界面文字一律不可选中（桌面软件的惯例：标题、按钮、标签、菜单不该拖出蓝底），
   只有消息正文与输入区保留可选中。带 !important 是因为宿主自己给若干处写了
   user-select: text，类选择器的优先级高于 html body，不强化压不住。 */
html[data-dcc-select="on"] body,
html[data-dcc-select="on"] body * {
  user-select: none !important;
  -webkit-user-select: none !important;
}
/* 消息正文（含其后代）可选 */
html[data-dcc-select="on"] body [data-conversation-scroll],
html[data-dcc-select="on"] body [data-conversation-scroll] * {
  user-select: text !important;
  -webkit-user-select: text !important;
}
/* 但消息区里的界面元件不算正文：按钮、操作栏、时间、改动卡片一律压回不可选 */
html[data-dcc-select="on"] body [data-conversation-scroll] button,
html[data-dcc-select="on"] body [data-conversation-scroll] button *,
html[data-dcc-select="on"] body [data-conversation-scroll] [role="button"],
html[data-dcc-select="on"] body [data-conversation-scroll] [role="button"] *,
html[data-dcc-select="on"] body [data-conversation-scroll] [class*="_action"],
html[data-dcc-select="on"] body [data-conversation-scroll] [class*="_action"] *,
html[data-dcc-select="on"] body [data-conversation-scroll] [class*="_time"],
html[data-dcc-select="on"] body [data-conversation-scroll] time,
html[data-dcc-select="on"] body [data-conversation-scroll] [data-changed-files="true"],
html[data-dcc-select="on"] body [data-conversation-scroll] [data-changed-files="true"] *,
/* 进行中的状态提示（「深度求索中，用时 1 秒…」）也是界面元件，不是正文 */
html[data-dcc-select="on"] body [data-conversation-scroll] [role="status"],
html[data-dcc-select="on"] body [data-conversation-scroll] [role="status"] *,
html[data-dcc-select="on"] body [data-conversation-scroll] [aria-live],
html[data-dcc-select="on"] body [data-conversation-scroll] [aria-live] *,
html[data-dcc-select="on"] body [data-conversation-scroll] [class*="_running"],
html[data-dcc-select="on"] body [data-conversation-scroll] [class*="_running"] *,
html[data-dcc-select="on"] body [data-conversation-scroll] [class*="_status"],
html[data-dcc-select="on"] body [data-conversation-scroll] [class*="_status"] * {
  user-select: none !important;
  -webkit-user-select: none !important;
}
/* 输入框那一片再压回不可选，否则整行（速率、余额、百分比）会被一起拖蓝 */
html[data-dcc-select="on"] body [data-conversation-region="composer"],
html[data-dcc-select="on"] body [data-conversation-region="composer"] * {
  user-select: none !important;
  -webkit-user-select: none !important;
}
/* 「本轮改动」卡片与消息时间属于界面元件，不是正文，一并压成不可选 */
html[data-dcc-select="on"] body [data-changed-files="true"],
html[data-dcc-select="on"] body [data-changed-files="true"] *,
html[data-dcc-select="on"] body time {
  user-select: none !important;
  -webkit-user-select: none !important;
}
/* 输入框本身放在最后，覆盖上面那条 */
html[data-dcc-select="on"] body input,
html[data-dcc-select="on"] body textarea,
html[data-dcc-select="on"] body [contenteditable="true"] {
  user-select: text !important;
  -webkit-user-select: text !important;
}
/* 会话标题（面包屑那一段）可选中，方便复制标题；
   只放行标题区，右侧的按钮组仍是不可选 */
html[data-dcc-select="on"] body [class*="_titleRow"],
html[data-dcc-select="on"] body [class*="_titleCluster"],
html[data-dcc-select="on"] body [class*="_crumb"],
html[data-dcc-select="on"] body [class*="_crumb"] * {
  user-select: text !important;
  -webkit-user-select: text !important;
}

/* ---------- 已归档会话：标题画删除线 ---------- */
html[data-dcc-enabled="on"] [class*="_sessionRow"][class*="_archived"] [class*="_title"] {
  text-decoration: line-through;
  text-decoration-thickness: 1px;
}

/* ---------- 主题差异微调 ---------- */
/* 深色主题背景更亮，展开文字需要再弱一档（工作区名称保持明显） */
html[data-dcc-dim="on"] body[data-ds-dark-theme] [class*="_sessionOverflowButton"] {
  color: var(--dsw-alias-label-tertiary) !important;
  opacity: .5 !important;
}
html[data-dcc-dot="on"] body[data-ds-dark-theme] [class*="_sessionRow"]::before {
  opacity: .28;
}
/* 浅色主题下导航 hover 与新会话常规底色略微加强 */
/* 浅色主题下选中会话的背景再强一点 */
html[data-dcc-enabled="on"] body:not([data-ds-dark-theme]) [class*="_sessionRow"][class*="_selected"] {
  box-shadow: inset 0 0 0 999px rgba(0, 0, 0, .04) !important;
}

/* 导航行：悬停弱、选中强。
   宿主的激活标记不在行类名上，而是按钮的 aria-current="page"，
   所以悬停作用在 :hover、选中作用在 [aria-current="page"]，两者叠出来才有层次。 */
html[data-dcc-enabled="on"] body[data-ds-dark-theme] nav[class*="_panelList"] [class*="_panelRow"]:hover {
  box-shadow: inset 0 0 0 999px rgba(255, 255, 255, .05) !important;
}
html[data-dcc-enabled="on"] body[data-ds-dark-theme] nav[class*="_panelList"] [class*="_panelRow"][aria-current="page"] {
  box-shadow: inset 0 0 0 999px rgba(255, 255, 255, .16) !important;
}
html[data-dcc-enabled="on"] body:not([data-ds-dark-theme]) nav[class*="_panelList"] [class*="_panelRow"]:hover {
  box-shadow: inset 0 0 0 999px rgba(0, 0, 0, .025) !important;
}
html[data-dcc-enabled="on"] body:not([data-ds-dark-theme]) nav[class*="_panelList"] [class*="_panelRow"][aria-current="page"] {
  box-shadow: inset 0 0 0 999px rgba(0, 0, 0, .07) !important;
}

/* 设置面板默认 800×800（宿主 SettingsRoot.module.css 里写死的），
   打开这个开关后放宽到 1200×900，长描述和表单不再频繁换行或被滚动截断。

   宽度上限和最大宽度要一起放宽：宿主原值是 calc(100vw - 48px)，
   不改的话窄窗口下会被这条先钳住，改动看不出效果。

   高度只改上限，边距沿用宿主的：它写的是
   min(800px, calc(100vh - 2 * max(24px, var(--dsh-frame-overlay-top, 24px))))，
   max-height 那半句原样搬过来，只把 800px 换成 900px。 */
html[data-dcc-settings-wide="on"] [class*="_overlay"]:has([class*="_navTitle"]) > [class*="_panel"] {
  width: 1200px !important;
  max-width: calc(100vw - 96px) !important;
  height: min(900px, calc(100vh - 2 * max(24px, var(--dsh-frame-overlay-top, 24px)))) !important;
}

/* 设置导航项：略矮一点，归「减小圆角与间距」管 */
html[data-dcc-radius="on"] [class*="_overlay"]:has([class*="_navTitle"]) [class*="_navCell"] {
  position: relative;
  height: 38px !important;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}
/* ---------- 左上角品牌区 ---------- */
html[data-dcc-logo="hidden"] [class*="_brand"]:not([class*="_brandMark"]):not([class*="_brandName"]):not([class*="_brandIdentity"]),
html[data-dcc-logo="hidden"] [class*="_railMark"] {
  display: none !important;
}
/* 隐藏 logo 后整行收平，让下方内容补位 */
html[data-dcc-logo="hidden"] [class*="_logoRow"] {
  height: 0 !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
}
`;

    /**
     * 把「新会话」作为导航行的一员：在 nav 首位插入一个使用 panelRow 类名的
     * 克隆按钮（宽度/内边距/行高/焦点环全部由宿主样式决定），原按钮在展开态
     * 隐藏、折叠窄栏时仍然使用。返回清理函数。
     */
    function installNewSessionRow() {
      const findNav = () => document.querySelector('nav[class*="_panelList"]');
      const findOriginal = () => document.querySelector('button[class*="_newSession"]');
      let clone = null;
      /* 宿主的导航项是两层：外层 _panelEntry 负责悬停底色和圆角，
         内层 _panelRow 是按钮本体。克隆必须保持同样的层级，
         把两层的类压在同一个元素上市，悬停底色会画错位置。 */
      let wrapper = null;
      let observer = null;
      let timer = null;
      let rafId = 0;

      const build = (nav, orig) => {
        const row = nav.querySelector('button[class*="_panelRow"]');
        if (row === null) return false;
        if (wrapper !== null) wrapper.remove();
        if (clone !== null) clone.remove();

        /* 外层：照抄宿主导航项外层的类。
           panelEntryWide 必须带上——它决定行的宽度和右侧留白，少了整行错位。

           但 panelEntryActive 要排除：那是「当前页面」的标记，
           取决于克隆时停在哪个页面。如果当时停在插件页，
           「插件」那一行带这个类，抄过来会让新会话行常亮
           （.panelEntryActive 的 background-color 是 interactive-bg-hover）。
           这个 bug 只在「插件页是新会话行创建时的当前页」时出现，
           所以看起来像随机发作。 */
        const entry = row.parentElement;
        wrapper = document.createElement('div');
        if (entry !== null) {
          for (const name of entry.classList) {
            if (name.includes('_panelEntryActive')) continue;
            wrapper.classList.add(name);
          }
        }
        wrapper.setAttribute('data-dcc-newrow-wrap', '');

        /* 内层：完整照抄按钮本体的类 */
        clone = document.createElement('button');
        clone.type = 'button';
        clone.setAttribute('data-dcc-newrow', '');
        clone.className = [...row.classList].join(' ') + ' dcc-newrow';
        const aria = orig.getAttribute('aria-label');
        if (aria !== null) clone.setAttribute('aria-label', aria);
        /* 图标包裹层：完整照抄 panelGlyph 的类，尺寸和居中都在它身上 */
        const icon = orig.querySelector('svg');
        if (icon !== null) {
          const source = row.querySelector('[class*="_panelGlyph"]');
          const glyph = document.createElement('span');
          if (source !== null) {
            for (const name of source.classList) glyph.classList.add(name);
          } else {
            glyph.className = 'dcc-newrow-glyph';
          }
          glyph.setAttribute('aria-hidden', 'true');
          glyph.appendChild(icon.cloneNode(true));
          clone.appendChild(glyph);
        }

        /* 标题也用宿主的 panelTitle 类——字号、颜色、溢出省略都在它身上 */
        const label = document.createElement('span');
        const titleSource = row.querySelector('[class*="_panelTitle"]');
        if (titleSource !== null) {
          for (const name of titleSource.classList) label.classList.add(name);
        }
        if (label.classList.length === 0) label.className = 'dcc-newrow-label';
        const text = orig.querySelector('[class*="_newSessionLabel"]');
        label.textContent = text !== null && text.textContent !== '' ? text.textContent : (isZh() ? '新会话' : 'New session');
        clone.appendChild(label);
        clone.addEventListener('click', (event) => {
          event.preventDefault();
          const current = findOriginal();
          if (current !== null) current.click();
        });
        wrapper.appendChild(clone);
        nav.insertBefore(wrapper, nav.firstElementChild);
        return true;
      };

      const ensure = () => {
        const nav = findNav();
        const orig = findOriginal();
        if (nav === null || orig === null) return false;
        /* 开关关掉时彻底还原：移除克隆行、去掉原按钮上的标记，
           让它回到宿主本来的样子，而不是仅靠 CSS 隐藏 */
        if (document.documentElement.dataset.dccEnabled !== 'on' || document.documentElement.dataset.dccNew !== 'on') {
          if (wrapper !== null) {
            wrapper.remove();
            wrapper = null;
          }
          if (clone !== null) {
            clone.remove();
            clone = null;
          }
          if (orig.getAttribute('data-dcc-original') !== null) orig.removeAttribute('data-dcc-original');
          return false;
        }
        if (orig.getAttribute('data-dcc-original') === null) orig.setAttribute('data-dcc-original', '');
        if (wrapper === null || clone === null || !wrapper.isConnected) return build(nav, orig);
        if (!nav.contains(wrapper)) nav.insertBefore(wrapper, nav.firstElementChild);
        /* 宿主文字（语言切换等）变化时，克隆行跟着更新 */
        const label = clone.querySelector('.dcc-newrow-label');
        const text = orig.querySelector('[class*="_newSessionLabel"]');
        if (label !== null && text !== null && text.textContent !== '' && label.textContent !== text.textContent) {
          label.textContent = text.textContent;
        }
        const aria = orig.getAttribute('aria-label');
        if (aria !== null && clone.getAttribute('aria-label') !== aria) clone.setAttribute('aria-label', aria);
        return true;
      };

      const schedule = () => {
        if (timer !== null) return;
        timer = window.setTimeout(() => {
          timer = null;
          ensure();
        }, 400);
      };

      const start = () => {
        if (ensure()) return;
        let tries = 0;
        const tick = () => {
          rafId = 0;
          if (ensure() || tries++ > 60) return;
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      };

      start();
      observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });
      /* 设置页关掉开关时立刻跑一遍 ensure，把克隆行和标记拆掉 */
      const onPref = () => ensure();
      window.addEventListener('dcc-newsession-pref', onPref);

      return () => {
        observer.disconnect();
        window.removeEventListener('dcc-newsession-pref', onPref);
        if (timer !== null) clearTimeout(timer);
        if (rafId !== 0) window.cancelAnimationFrame(rafId);
        if (wrapper !== null) wrapper.remove();
        if (clone !== null) clone.remove();
        const orig = findOriginal();
        if (orig !== null) orig.removeAttribute('data-dcc-original');
      };
    }

    /**
     * 会话行悬停时只留「…」菜单和置顶按钮，其余（宿主的归档、各插件加的）隐藏。
     * 按钮上只有共用的 iconButton 类，所以按 data-context-menu-trigger 和 aria-label
     * 认人：菜单按钮带前者，置顶按钮的 aria-label 里是「置顶会话 / 取消置顶 / pin」。
     */
    function installRowActionFilter() {
      let lastRow = null;

      const isPinButton = (btn) => /置顶|pin/i.test(btn.getAttribute('aria-label') || '');

      const filterRow = (row) => {
        if (row === null) return;
        const actions = row.querySelector('[class*="_rowActions"]');
        if (actions === null) return;
        const buttons = Array.from(actions.querySelectorAll('button'));
        /* 认不出置顶按钮（例如界面是其它语言，或这一行本来就没有置顶）时整行不动：
           宁可不生效，也不要把用户需要的按钮误藏掉。 */
        if (!buttons.some(isPinButton)) return;
        for (const btn of buttons) {
          const keep = btn.hasAttribute('data-context-menu-trigger') || isPinButton(btn);
          if (keep) {
            if (btn.hasAttribute('data-dcc-hidden')) btn.removeAttribute('data-dcc-hidden');
          } else if (!btn.hasAttribute('data-dcc-hidden')) {
            btn.setAttribute('data-dcc-hidden', '');
          }
        }
      };

      /* 只在这里处理：指针进入哪一行就标记哪一行。
         早先还挂了一个 MutationObserver 定期全量扫描，滚动时虚拟列表频繁改 DOM，
         每 400ms 扫一遍所有会话行，反而成了新的卡顿源，已移除。 */
      const onPointer = (event) => {
        /* 总开关关闭时，把之前打上的隐藏标记全部撤掉 */
        if (document.documentElement.dataset.dccEnabled !== 'on') {
          const marked = document.querySelectorAll('[data-dcc-hidden]');
          for (const el of marked) el.removeAttribute('data-dcc-hidden');
          return;
        }
        if (document.documentElement.dataset.dccRowButtons !== 'on') return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        const row = target.closest('[class*="_sessionRow"]');
        if (row === null || row === lastRow) return;
        lastRow = row;
        filterRow(row);
      };

      /* 开关切换后立刻撤掉/重建标记，不必等鼠标再划过去 */
      const onPrefs = (event) => {
        if (!event.detail || event.detail.key !== 'hideRowButtons') return;
        const marked = document.querySelectorAll('[data-dcc-hidden]');
        for (const el of marked) el.removeAttribute('data-dcc-hidden');
        lastRow = null;
      };
      window.addEventListener('dcc-prefs-changed', onPrefs);
      document.addEventListener('pointerover', onPointer, true);
      document.addEventListener('focusin', onPointer, true);
      return () => {
        window.removeEventListener('dcc-prefs-changed', onPrefs);
        document.removeEventListener('pointerover', onPointer, true);
        document.removeEventListener('focusin', onPointer, true);
        const marked = document.querySelectorAll('[data-dcc-hidden]');
        for (const el of marked) el.removeAttribute('data-dcc-hidden');
      };
    }

    /**
     * 会话视图切换（对话 / 轨迹）从标签行搬到顶部工具区，做成一个分段控件。
     * 原标签行只是被 CSS 隐藏，按钮仍在 DOM 里——点击自绘按钮时转发给它，
     * 选中态则跟着原按钮的 aria-selected 走，所以和宿主的真实状态永远一致。
     */
    function installViewSwitcher() {
      let bar = null;
      let observer = null;
      let timer = null;
      let prefTimer = null;
      let rafId = 0;
      /* 正在淡出的旧控件被临时挂到 body 上，卸载时要一起收走 */
      const ghosts = new Set();

      const findTabs = () => document.querySelector('[data-conversation-tabs]');
      const findHost = () => document.querySelector('[class*="_headerUtilities"]');
      /* 视图控件始终折叠：只显示「当前激活」+「⋯」，其余收进菜单。 */
      let segMenu = null;
      let segMenuGuard = null;
      let segMenuAnchor = null;
      const closeSegMenu = () => {
        if (segMenu !== null) {
          segMenu.remove();
          segMenu = null;
        }
        if (segMenuAnchor !== null) {
          segMenuAnchor.removeAttribute('data-open');
          /* 主动移除焦点：否则 :focus-within 会一直成立，鼠标移走后控件还留在那里 */
          if (typeof segMenuAnchor.blur === 'function') segMenuAnchor.blur();
          segMenuAnchor = null;
        }
        if (segMenuGuard !== null) {
          document.removeEventListener('pointerdown', segMenuGuard, true);
          segMenuGuard = null;
        }
      };

      const syncActive = () => {
        if (bar === null) return;
        const tabs = findTabs();
        if (tabs === null) return;
        const sources = Array.from(tabs.querySelectorAll('button[role="tab"]'));
        const activeIndex = sources.findIndex((el) => el.getAttribute('aria-selected') === 'true');
        /* 按钮上显示当前视图名 */
        const label = bar.querySelector('.dcc-trigger-label');
        if (label !== null && sources[activeIndex] !== undefined) {
          const text = (sources[activeIndex].textContent || '').trim();
          if (label.textContent !== text) label.textContent = text;
        }
        /* 第一个视图（对话）之外的页面，控件要常驻显示当前视图名。
           宿主切视图的中间态可能一个选中项都没有（activeIndex 为 -1），
           这时保持上一次的状态，不要误判成「回到对话」而闪一下隐藏。 */
        if (activeIndex >= 0) {
          bar.dataset.pinned = activeIndex > 0 ? 'true' : 'false';
        }
      };

      const build = (tabs, host) => {
        /* 旧控件先淡出再移除，新控件从透明淡入——这样重建时是渐变而不是硬切 */
        if (bar !== null) {
          const old = bar;
          const rect = old.getBoundingClientRect();
          /* 控件已经被宿主摘掉时 rect 全是 0，照着定位会把它摆到窗口左上角。
             这种情况直接丢掉，不做淡出。 */
          /* 控件平时是隐藏的（opacity:0），只有标题栏被悬停时才可见。
             不可见时做淡出没有意义，反而会凭空闪一下，所以直接丢掉。 */
          const visible = old.isConnected && rect.width > 0
            && window.getComputedStyle(old).opacity !== '0';
          if (!visible) {
            old.remove();
          } else {
            /* 把旧控件固定到原位置、脱离布局流再淡出——
               否则新旧两个都在标题栏里会互相挤动，看不出「淡出」这个动作。 */
            old.style.position = 'fixed';
            old.style.left = `${rect.left}px`;
            old.style.top = `${rect.top}px`;
            old.style.margin = '0';
            old.style.pointerEvents = 'none';
            old.style.zIndex = '1';
            document.body.appendChild(old);
            ghosts.add(old);
            window.requestAnimationFrame(() => {
              old.style.opacity = '0';
            });
            window.setTimeout(() => {
              old.remove();
              ghosts.delete(old);
            }, 300);
          }
          bar = null;
        }
        bar = document.createElement('div');
        bar.className = 'dcc-segmented';
        closeSegMenu();
        const sources = Array.from(tabs.querySelectorAll('button[role="tab"]'));
        const activeIndex = sources.findIndex((el) => el.getAttribute('aria-selected') === 'true');

        /* 把点击转发给宿主对应的标签按钮 */
        const forward = (index) => {
          const current = findTabs();
          if (current === null) return;
          const target = current.querySelectorAll('button[role="tab"]')[index];
          if (target !== undefined) target.click();
        };


        /* 控件就是一个普通的下拉按钮：当前视图名 + 箭头，点整块展开菜单 */
        {
          const activeIdx = activeIndex >= 0 ? activeIndex : 0;
          const trigger = document.createElement('button');
          trigger.type = 'button';
          trigger.className = 'dcc-trigger';
          trigger.setAttribute('aria-haspopup', 'menu');
          const textNode = document.createElement('span');
          textNode.className = 'dcc-trigger-label';
          textNode.textContent = sources[activeIdx] === undefined
            ? ''
            : (sources[activeIdx].textContent || '').trim();
          trigger.appendChild(textNode);

          const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          arrow.setAttribute('class', 'dcc-trigger-arrow');
          arrow.setAttribute('viewBox', '0 0 16 16');
          arrow.setAttribute('aria-hidden', 'true');
          const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          arrowPath.setAttribute('d', 'M4 6.5 8 10.5 12 6.5');
          arrowPath.setAttribute('fill', 'none');
          arrowPath.setAttribute('stroke', 'currentColor');
          arrowPath.setAttribute('stroke-width', '1.6');
          arrowPath.setAttribute('stroke-linecap', 'round');
          arrowPath.setAttribute('stroke-linejoin', 'round');
          arrow.appendChild(arrowPath);
          trigger.appendChild(arrow);
          bar.appendChild(trigger);

          const more = trigger;
          more.addEventListener('click', (event) => {
            event.stopPropagation();
            if (segMenu !== null) { closeSegMenu(); return; }
            const rect = bar.getBoundingClientRect();
            const menu = document.createElement('div');
            menu.className = 'dcc-seg-menu';
            /* 先插进 DOM 再量宽度，右边缘对齐到按钮右侧 —— 菜单宽度由内容决定，
               不能用固定值估算，否则会对不齐。 */
            /* 用 right 对齐按钮右边缘，不需要先量宽度——
               量宽度要读一次布局，会强制重排，表现为点击后慢半拍。 */
            menu.style.right = (window.innerWidth - rect.right) + 'px';
            menu.style.top = rect.bottom + 6 + 'px';
            const live = findTabs();
            const list = live === null ? [] : Array.from(live.querySelectorAll('button[role="tab"]'));
            const act = list.findIndex((el) => el.getAttribute('aria-selected') === 'true');
            /* 列出全部视图，当前选中的那项做标记——和标准下拉菜单一致 */
            list.forEach((source, index) => {
              const entry = document.createElement('button');
              entry.type = 'button';
              entry.className = 'dcc-seg-menu-item';
              const label = document.createElement('span');
              label.className = 'dcc-seg-menu-label';
              label.textContent = (source.textContent || '').trim();
              const check = document.createElement('span');
              check.className = 'dcc-seg-menu-check';
              check.setAttribute('aria-hidden', 'true');
              entry.append(label, check);
              if (index === act) {
                entry.dataset.active = 'true';
                entry.setAttribute('aria-current', 'true');
              }
              entry.addEventListener('click', () => {
                closeSegMenu();
                if (index === act) return;
                forward(index);
              });
              menu.appendChild(entry);
            });
            document.body.appendChild(menu);
            /* 视图菜单属于「菜单」，跟「为菜单和窗口添加动画」这个开关走：
               关掉时直接出现，不再缩放淡入。 */
            if (document.documentElement.dataset.dccTransition === 'on') {
              menu.style.transformOrigin = 'top right';
              menu.style.animation = 'dcc-plain-in .13s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1))';
            }
            segMenu = menu;
            segMenuAnchor = more;
            more.setAttribute('data-open', 'true');
            window.setTimeout(() => {
              const onDown = (ev) => {
                if (segMenu !== menu) return;
                if (menu.contains(ev.target) || more.contains(ev.target)) return;
                closeSegMenu();
              };
              document.addEventListener('pointerdown', onDown, true);
              segMenuGuard = onDown;
            }, 0);
          });
        }
        host.insertBefore(bar, host.firstChild);
        syncActive();
        /* 重建后如果这一页需要常驻显示（非对话视图），让它淡入而不是直接跳出来 */
        if (bar.dataset.pinned === 'true') {
          const fresh = bar;
          fresh.style.opacity = '0';
          window.requestAnimationFrame(() => {
            if (fresh.isConnected) fresh.style.opacity = '';
          });
        }
      };

      const ensure = () => {
        /* 开关关掉时把自绘控件撤掉，标签行由 CSS 恢复原样 */
        if (document.documentElement.dataset.dccEnabled !== 'on'
          || document.documentElement.dataset.dccCompactHeader !== 'on') {
          if (bar !== null) { bar.remove(); bar = null; }
          return;
        }
        const tabs = findTabs();
        const host = findHost();
        /* 切换工作区时 tabs 会短暂消失再回来。这时别急着删控件——
           等它回来时不一定还有新的 DOM 变化来触发重建，控件就永久丢了。
           只有 host 真的没了才清掉。 */
        if (host === null) {
          if (bar !== null) { bar.remove(); bar = null; }
          return;
        }
        if (tabs === null) return;
        const count = tabs.querySelectorAll('button[role="tab"]').length;
        /* 切换工作区那一瞬标签还没渲染完，数量会短暂变成 0。
           这时如果按「数量不一致」去重建，就会闪一下。等它稳定下来再说。 */
        if (count === 0) return;
        /* 控件还在 DOM 里、只是容器换了 → 直接搬过去，不要重建（重建会闪一下） */
        if (bar !== null && bar.isConnected && bar.parentElement !== host) {
          host.insertBefore(bar, host.firstChild);
        }
        /* 控件固定只有两项（激活项 + ⋯），不能拿它和标签总数比，
           否则每次都会判定「数量不一致」→ 反复重建 → 看起来一直在闪。 */
        if (bar === null || !bar.isConnected) build(tabs, host);
        else syncActive();
      };

      const schedule = () => {
        if (timer !== null) return;
        timer = window.setTimeout(() => {
          timer = null;
          ensure();
        }, 350);
      };

      ensure();
      /* 切视图时 aria-selected 一变就立刻同步，不走 350ms 防抖：
         否则非对话视图下要等半拍控件才常驻出来。 */
      const onSelect = () => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        ensure();
      };
      observer = new MutationObserver((records) => {
        const selected = records.some((record) => record.type === 'attributes');
        if (selected) onSelect();
        else schedule();
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-selected'],
      });

      /* 紧凑化和完整模式这两个开关变化时重建控件。
         属性由 applyPrefs 在重渲染时写入，因此延后两帧再建，
         否则 ensure 读到的还是旧属性值。 */
      const onPrefs = (event) => {
        if (!event.detail) return;
        const key = event.detail.key;
        if (key !== 'compactHeader') return;
        if (prefTimer !== null) clearTimeout(prefTimer);
        prefTimer = window.setTimeout(() => {
          prefTimer = null;
          rafId = window.requestAnimationFrame(() => {
            rafId = 0;
            ensure();
          });
        }, 0);
      };
      window.addEventListener('dcc-prefs-changed', onPrefs);

      return () => {
        window.removeEventListener('dcc-prefs-changed', onPrefs);
        observer.disconnect();
        if (timer !== null) clearTimeout(timer);
        if (prefTimer !== null) clearTimeout(prefTimer);
        if (rafId !== 0) window.cancelAnimationFrame(rafId);
        closeSegMenu();
        if (bar !== null) bar.remove();
        for (const ghost of ghosts) ghost.remove();
        ghosts.clear();
      };
    }

    /**
     * 切换会话时正文会短暂显示一行「载入历史」提示（宿主的 _hint）。
     * 它默认贴在左上角，这里把它挪到正文中心，并在文字上方加一个鲸鱼图标，
     * 和启动遮罩的观感统一。文字内容不写死——只包一层容器，原文照读。
     */
    function installHistoryHint() {
      let observer = null;
      let rafId = 0;

      const decorate = () => {
        /* 白名单：只在会话正文区里找 _hint。
           宿主在别处也用了同一个类名（内置插件详情页就有一处），
           全局 querySelector 会抓错地方。 */
        const host = document.querySelector('[data-conversation-scroll]');
        if (host === null) return;
        const hint = host.querySelector('[class*="_hint"]');
        if (hint === null) return;
        if (hint.querySelector('[data-dcc-hint-fish]') !== null) return;

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 23.16 17.04');
        svg.setAttribute('data-dcc-hint-fish', '');
        svg.setAttribute('aria-hidden', 'true');
        const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        shape.setAttribute('d', FISH_LOGO_PATH);
        const darkNow = document.body.hasAttribute('data-ds-dark-theme')
          || document.documentElement.hasAttribute('data-ds-dark-theme');
        shape.setAttribute('fill', darkNow ? '#ffffff' : '#000000');
        svg.appendChild(shape);
        hint.insertBefore(svg, hint.firstChild);

        /* 宿主加载页的适配在 installBootHint 里独立处理，这里只负责会话界面的情况 */
        center(hint);
      };
      /* 按正文区域（而不是视口）的中心定位：侧栏展开时两者差一截。 */
      const center = (hint) => {
        const host = document.querySelector('[data-conversation-scroll]');
        if (host === null) return;
        const rect = host.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        hint.style.left = rect.left + rect.width / 2 + 'px';
        /* 正文区的几何中心偏下——底部有输入框占位，视觉中心要高一些 */
        hint.style.top = rect.top + rect.height / 2 - 64 + 'px';
      };

      /* 切换会话时正文是整体换掉的，但容器本身常驻，
         animation 只播一次，之后再切就看不到了。这里在提示消失后
         手动重播一次：先摘掉动画类、强制重排、再挂回去。 */
      let lastHadHint = false;
      const replayFade = () => {
        /* 同样限定在正文区内——_column / _marks 这些名字在别处也可能出现 */
        const area = document.querySelector('[data-conversation-scroll]');
        if (area === null) return;
        const targets = [
          area.querySelector('[class*="_column"]'),
          area.querySelector('[class*="_marks"]'),
        ].filter((el) => el !== null && el.getBoundingClientRect().height > 0);
        if (targets.length === 0) return;
        for (const el of targets) el.removeAttribute('data-dcc-fade-in');
        /* 读一次布局，让移除生效，再挂回去才会重播 */
        void document.body.offsetHeight;
        for (const el of targets) el.setAttribute('data-dcc-fade-in', '');
      };

      const watchHint = () => {
        /* 和 decorate 一样只看正文区的提示 */
        const host = document.querySelector('[data-conversation-scroll]');
        const hint = host === null ? null : host.querySelector('[class*="_hint"]');
        const hasHint = hint !== null;
        /* 由「有提示」变成「没提示」，说明这一轮内容已经就位 */
        if (lastHadHint && !hasHint) replayFade();
        lastHadHint = hasHint;
      };

      const schedule = () => {
        if (rafId !== 0) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (document.documentElement.dataset.dccEnabled !== 'on') return;
          decorate();
          watchHint();
        });
      };

      observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });

      return () => {
        observer.disconnect();
        if (rafId !== 0) window.cancelAnimationFrame(rafId);
        for (const el of document.querySelectorAll('[data-dcc-hint-fish]')) el.remove();
        for (const el of document.querySelectorAll('[data-dcc-fade-in]')) el.removeAttribute('data-dcc-fade-in');
      };
    }

    /**
     * 安装/更新/降级后的重载提示。
     *
     * 插件是运行期动态注入的，有些宿主元素在注入那一刻还没渲染出来，
     * 少数依赖它们的模块（视图切换控件、新会话行克隆）可能来不及建立。
     * 重新载入一次就都正常了。
     *
     * 判定用 localStorage 里的版本标记：
     *   标记缺失      → 首次安装
     *   标记不等于当前 → 升级或降级
     * 两种情况都提示；标记相同则不打扰。
     *
     * 不自动刷新——那会在用户正用着的时候把页面抽走。
     * 弹一个对话框，把决定权交回给用户。
     */
    function installFirstRunNotice() {
      if (document.documentElement.dataset.dccEnabled !== 'on') return () => {};
      const KEY = `${NAME}:installed`;
      let last = null;
      try {
        last = localStorage.getItem(KEY);
        localStorage.setItem(KEY, VERSION);
      } catch {
        /* 存储不可用时不提示，也不影响其它功能 */
        return () => {};
      }
      if (last === VERSION) return () => {};

      let modal = null;
      let timer = 0;

      /* 界面是否真的画出来了。启动遮罩和这个弹窗都靠它判断——
         遮罩还没收走（宿主的加载页还在）时弹窗会浮在一片空黑上，
         看不到被压暗的界面，观感像「背景是纯黑」。 */
      const ready = () => {
        const sidebar = document.querySelector('[class*="_root"]:has(nav[class*="_panelList"])');
        if (sidebar === null) return false;
        const rect = sidebar.getBoundingClientRect();
        return rect.width > 100 && rect.height > 100;
      };

      /* 轮询等待界面就绪，最多等 20 秒；超时也弹，总比一直不提示好 */
      let waited = 0;
      const waitReady = () => {
        timer = 0;
        if (modal !== null) return;
        if (ready() || waited >= 20000) { show(); return; }
        waited += 200;
        timer = window.setTimeout(waitReady, 200);
      };
      timer = window.setTimeout(waitReady, 1000);

      const close = () => {
        if (modal !== null) { modal.remove(); modal = null; }
        document.removeEventListener('keydown', onKey, true);
      };

      const onKey = (event) => {
        if (event.key === 'Escape') close();
      };

      function show() {
        timer = 0;
        if (modal !== null) return;

        modal = document.createElement('div');
        modal.className = 'dcc-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-label', NAME);

        const mask = document.createElement('div');
        mask.className = 'dcc-modal-mask';

        const card = document.createElement('div');
        card.className = 'dcc-modal-card';

        const content = document.createElement('div');
        content.className = 'dcc-modal-content';

        const title = document.createElement('div');
        title.className = 'dcc-modal-title';
        title.textContent = `${NAME} ${VERSION}`;

        const body = document.createElement('div');
        body.className = 'dcc-modal-body';
        body.textContent = isZh()
          ? '安装/更新完成。需要重新载入一次前端界面，确保功能正常生效。\n此操作不会影响运行中的任务。'
          : 'Installed/updated. Reload the frontend once so every feature takes effect.\nRunning tasks are not affected.';

        content.append(title, body);

        const actions = document.createElement('div');
        actions.className = 'dcc-modal-actions';

        const later = document.createElement('button');
        later.type = 'button';
        later.className = 'dcc-modal-btn';
        later.textContent = isZh() ? '稍后自行重启' : 'Restart later';
        later.addEventListener('click', close);

        const reload = document.createElement('button');
        reload.type = 'button';
        reload.className = 'dcc-modal-btn dcc-modal-cta';
        reload.textContent = isZh() ? '立即重载' : 'Reload now';
        reload.addEventListener('click', () => {
          window.location.reload();
        });

        actions.append(later, reload);
        card.append(content, actions);
        modal.append(mask, card);
        document.body.appendChild(modal);
        /* Esc 关闭：用捕获阶段，先于宿主自己的 Esc 处理 */
        document.addEventListener('keydown', onKey, true);
        reload.focus();
      }

      return () => {
        if (timer !== 0) window.clearTimeout(timer);
        close();
      };
    }

    /**
     * 宿主加载页（开机时的 "Loading plugins…" 那一屏）的外观适配。
     *
     * ⚠️ 这是一块**高耦合**的补丁，和下面这些宿主实现细节绑死：
     *
     *   | 依赖                     | 用途                             |
     *   | ------------------------ | -------------------------------- |
     *   | [data-dsh-boot]          | 加载页根节点，用来界定作用范围     |
     *   | [class*="_hint"]         | 提示文字，和会话界面的载入提示共用 |
     *   | [data-dsh-boot-spinner]  | 旋转圈                           |
     *   | [class*="_spinner"]      | 旋转圈（备用选择器）              |
     *   | 文本含 "HARNESS"         | 要隐藏的品牌字样                  |
     *
     * 做两件事：
     *   1. 把提示文字挪到视口正中（宿主原本让它和 HARNESS 并排）
     *   2. 隐藏 HARNESS 字样和旋转圈，只留鲸鱼 + 提示文字
     *
     * 第 1 点必须和 HARNESS 的隐藏**同一帧**完成——如果只把文字改成
     * fixed 居中、HARNESS 晚一帧才藏，中间会露出两者叠在屏幕中间一瞬间。
     *
     * 失效表现：宿主改版后，加载页恢复原样，不报错，也不影响其它功能。
     *
     * 要整体移除时：删掉本函数 + 调用处 removeBootHint + 下面对应的
     * CSS（搜 BOOT-HINT），不会牵连别的模块。
     */
    function installBootHint() {
      let observer = null;
      let rafId = 0;

      const apply = () => {
        const boot = document.querySelector('[data-dsh-boot]');
        if (boot === null) return;

        const hint = boot.querySelector('[class*="_hint"]');
        if (hint !== null && hint.getAttribute('data-dcc-boot-hint') === null) {
          hint.setAttribute('data-dcc-boot-hint', '');

          /* 鲸鱼图标放在提示文字上方，和会话界面的载入提示同一套做法 */
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', '0 0 23.16 17.04');
          svg.setAttribute('data-dcc-hint-fish', '');
          svg.setAttribute('aria-hidden', 'true');
          const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          shape.setAttribute('d', FISH_LOGO_PATH);
          const darkNow = document.body.hasAttribute('data-ds-dark-theme')
            || document.documentElement.hasAttribute('data-ds-dark-theme');
          shape.setAttribute('fill', darkNow ? '#ffffff' : '#000000');
          svg.appendChild(shape);
          hint.insertBefore(svg, hint.firstChild);

          hint.style.position = 'fixed';
          hint.style.top = '50%';
          hint.style.left = '50%';
          hint.style.transform = 'translate(-50%, -50%)';
        }

        /* HARNESS 按文字内容匹配，不认类名——它没有稳定的类名可用。
           用正则而非全等：实际的 textContent 常带空格或标点。 */
        for (const el of boot.querySelectorAll('*')) {
          if (el.getAttribute('data-dcc-boot-brand') !== null) continue;
          if (!/HARNESS/i.test(el.textContent || '')) continue;
          /* 只藏最内层那个，避免把整块容器一起藏掉 */
          const inner = [...el.querySelectorAll('*')].filter(
            (c) => /HARNESS/i.test(c.textContent || ''),
          );
          if (inner.length > 0) continue;
          el.setAttribute('data-dcc-boot-brand', '');
          el.style.display = 'none';
        }

        /* 处理完了，放行显示 */
        boot.setAttribute('data-dcc-boot-ready', '');
      };

      const schedule = () => {
        if (rafId !== 0) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (document.documentElement.dataset.dccEnabled !== 'on') return;
          apply();
        });
      };

      observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });

      return () => {
        observer.disconnect();
        if (rafId !== 0) window.cancelAnimationFrame(rafId);
        /* 还原被本模块改过的东西，避免卸载后留下半截样式 */
        for (const el of document.querySelectorAll('[data-dcc-boot-hint]')) {
          el.removeAttribute('data-dcc-boot-hint');
          el.style.position = '';
          el.style.top = '';
          el.style.left = '';
          el.style.transform = '';
        }
        for (const el of document.querySelectorAll('[data-dcc-boot-brand]')) {
          el.removeAttribute('data-dcc-boot-brand');
          el.style.display = '';
        }
        for (const el of document.querySelectorAll('[data-dcc-boot-ready]')) {
          el.removeAttribute('data-dcc-boot-ready');
        }
        for (const el of document.querySelectorAll('[data-dcc-hint-fish]')) el.remove();
      };
    }

    /**
     * 在会话标题栏右上角的「⋯」菜单末尾追加一项「重载前端界面」。
     * 那个菜单是宿主 React 渲染的，插不进去子节点，只能在它打开后
     * 往 DOM 里补一个外观一致的按钮，点击等价于 location.reload()。
     */
    function installReloadMenuItem() {
      const MENU = '[role="menu"]';
      let observer = null;
      let timer = null;

      const findMenu = () => {
        const host = document.querySelector('[class*="_headerUtilities"]');
        if (host === null) return null;
        const hostRect = host.getBoundingClientRect();
        const menus = document.querySelectorAll(MENU);
        for (let i = 0; i < menus.length; i += 1) {
          const menu = menus[i];
          if (menu.querySelector('[data-dcc-reload-item]') !== null) continue;
          /* 只认贴在标题栏下方展开的那个菜单：它的顶边要落在工具区的下方附近。
             头像菜单、子菜单的顶边都在其它位置，会被排除掉。 */
          const rect = menu.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (rect.top < hostRect.top - 4) continue;
          if (rect.top > hostRect.bottom + 24) continue;
          if (rect.right < hostRect.left - 8) continue;
          return menu;
        }
        return null;
      };

      const addItem = () => {
        const menu = findMenu();
        if (menu === null) return;
        if (menu.querySelector('[data-dcc-reload-item]') !== null) return;

        const item = document.createElement('button');
        item.type = 'button';
        item.setAttribute('data-dcc-reload-item', '');
        item.className = 'dcc-menu-extra';

        /* 刷新图标：一个带箭头的圆，和工具栏那个刷新按钮同一套语义 */
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        icon.setAttribute('viewBox', '0 0 16 16');
        icon.setAttribute('class', 'dcc-menu-extra-icon');
        icon.setAttribute('aria-hidden', 'true');
        const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arc.setAttribute('d', 'M13 8a5 5 0 1 1-1.46-3.54');
        arc.setAttribute('fill', 'none');
        arc.setAttribute('stroke', 'currentColor');
        arc.setAttribute('stroke-width', '1.4');
        arc.setAttribute('stroke-linecap', 'round');
        const tip = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        tip.setAttribute('d', 'M13 2.6V5.2h-2.6');
        tip.setAttribute('fill', 'none');
        tip.setAttribute('stroke', 'currentColor');
        tip.setAttribute('stroke-width', '1.4');
        tip.setAttribute('stroke-linecap', 'round');
        tip.setAttribute('stroke-linejoin', 'round');
        icon.append(arc, tip);

        const label = document.createElement('span');
        label.textContent = isZh() ? '重载前端界面' : 'Reload frontend';
        item.append(icon, label);
        item.addEventListener('click', (event) => {
          event.stopPropagation();
          window.setTimeout(() => window.location.reload(), 0);
        });
        /* 宿主的菜单项都在内层滚动容器里，加在外层会错位。 */
        const viewport = menu.querySelector('[class*="_viewport"]') || menu;
        viewport.appendChild(item);
      };

      /* 用 rAF 而不是延时：菜单一出现，下一帧就把项补上，
         不会出现「菜单先显示、项晚半拍才冒出来」的情况。 */
      let rafId = 0;
      const schedule = () => {
        if (rafId !== 0) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (document.documentElement.dataset.dccEnabled !== 'on') return;
          addItem();
        });
      };

      observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });

      return () => {
        observer.disconnect();
        if (rafId !== 0) window.cancelAnimationFrame(rafId);
        for (const el of document.querySelectorAll('[data-dcc-reload-item]')) el.remove();
      };
    }

    function DeleteSessionIcon() {
      return h('svg', { viewBox: '0 0 1024 1024', width: 16, height: 16, 'aria-hidden': true, focusable: false },
        h('path', {
          fill: '#F72B2B',
          d: 'M99.584 234.666667H42.666667a42.666667 42.666667 0 1 1 0-85.333334h938.666666a42.666667 42.666667 0 0 1 0 85.333334H184.917333v625.749333A71.125333 71.125333 0 0 0 256 931.584h512a71.125333 71.125333 0 0 0 71.125333-71.125333V362.666667a42.666667 42.666667 0 0 1 85.333334 0v497.749333A156.458667 156.458667 0 0 1 768 1016.917333H256a156.458667 156.458667 0 0 1-156.458667-156.458666z m298.666667-142.208a42.666667 42.666667 0 1 1 0-85.333334h227.541333a42.666667 42.666667 0 0 1 0 85.333334z m-42.666667 298.666666a42.666667 42.666667 0 0 1 85.333333 0v341.333334a42.666667 42.666667 0 0 1-85.333333 0z m227.541333 0a42.666667 42.666667 0 1 1 85.333334 0v341.333334a42.666667 42.666667 0 1 1-85.333334 0z',
        }));
    }

    function installSessionDelete(ctx) {
      let MenuItemButton;
      try { MenuItemButton = require('@deepseek-ai/dsh-client-ui-primitives/client')?.MenuItemButton; } catch { /* 使用标准菜单按钮 */ }
      const t = (zh, en) => isZh() ? zh : en;
      const enabled = () => document.documentElement.dataset.dccSessionDelete === 'on';
      let dialog = null;
      let disposed = false;

      function blocked(ids) {
        const rows = ctx.sessions.list.getSnapshot().byId;
        if (ids.some(id => rows[id]?.retainedBy?.mainView > 0)) return 'current';
        if (ids.some(id => rows[id]?.running)) return 'active';
      }

      async function request(sessionId, confirmedIds) {
        const response = await fetch('/api/dsh-ui-plus/session-delete', {
          method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, action: confirmedIds ? 'delete' : 'preview', confirmedIds }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.ok !== true) {
          return { error: result?.error || (response.status === 404 ? 'unsupported' : 'failed') };
        }
        return result;
      }

      function openDelete(sessionId, title) {
        if (disposed || !enabled() || dialog) return;
        const modal = document.createElement('dialog');
        dialog = modal;
        modal.className = 'dcc-update-dialog dcc-delete-dialog';
        modal.setAttribute('aria-label', t('删除会话', 'Delete session'));
        modal.setAttribute('aria-describedby', 'dcc-delete-message');
        modal.innerHTML = '<div class="dcc-modal-content"><div class="dcc-modal-title"></div><div class="dcc-modal-body" id="dcc-delete-message" aria-live="polite"></div></div><div class="dcc-modal-actions"><button type="button" class="dcc-modal-btn" autofocus></button><button type="button" class="dcc-modal-btn dcc-delete-confirm" hidden></button></div>';
        const message = modal.querySelector('.dcc-modal-body');
        const [cancel, confirm] = modal.querySelectorAll('button');
        modal.querySelector('.dcc-modal-title').textContent = t('删除会话', 'Delete session');
        cancel.textContent = t('取消', 'Cancel');
        confirm.textContent = t('永久删除', 'Delete permanently');
        message.textContent = t('正在检查会话…', 'Checking session…');
        const close = () => {
          modal.close();
          modal.remove();
          if (dialog === modal) dialog = null;
        };
        cancel.onclick = close;
        modal.oncancel = event => { event.preventDefault(); if (!cancel.disabled) close(); };
        modal.onclick = event => {
          if (event.target !== modal || cancel.disabled) return;
          const rect = modal.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
        };
        document.body.append(modal);
        modal.showModal();
        const finish = text => {
          if (dialog !== modal) return;
          message.textContent = text;
          confirm.hidden = true;
          cancel.disabled = false;
          cancel.textContent = t('关闭', 'Close');
          cancel.focus();
        };
        const fail = code => finish(new Map([
          ['current', t('请先切换到其他会话，再删除当前打开的会话。', 'Switch away from the open session before deleting it.')],
          ['active', t('会话或关联会话正在使用中，请先停止任务再试。', 'A session is in use. Stop running tasks first.')],
          ['missing', t('找不到该会话，请刷新会话列表。', 'Session not found. Refresh the session list.')],
          ['changed', t('关联会话已变化，请重新打开删除菜单核对。', 'Related sessions changed. Review the deletion again.')],
          ['unsupported', t('当前 DSH 或存储后端不支持永久删除。', 'The current DSH host or storage backend does not support permanent deletion.')],
          ['subagent', t('子代理会话只能随父会话一起删除。', 'Subagent sessions can only be deleted with their parent.')],
          ['partial', t('删除未完全成功，请刷新会话列表并检查 DSH 日志。', 'Deletion was incomplete. Refresh the list and check the DSH log.')],
          ['network', t('无法确认操作结果，请检查连接并刷新会话列表。', 'Could not verify the result. Check the connection and refresh the list.')],
        ]).get(code) || t('操作失败，请检查 DSH 日志。', 'Operation failed. Check the DSH log.'));

        async function preview() {
          const initial = blocked([sessionId]);
          if (initial) return fail(initial);
          const { ids, error } = await request(sessionId);
          if (dialog !== modal) return;
          if (error || !Array.isArray(ids) || !ids.includes(sessionId)) return fail(error);
          const warning = blocked(ids);
          if (warning) return fail(warning);
          const related = ids.length - 1;
          const extra = related ? t(`及其 ${related} 个关联会话（子代理或侧边会话）`, ` and ${related} related subagent or side sessions`) : '';
          message.textContent = t(`将永久删除“${title}”${extra}的本地历史记录与投影缓存。此操作无法撤销。`,
            `Permanently delete local history and projection cache for “${title}”${extra}? This cannot be undone.`);
          confirm.hidden = false;
          confirm.onclick = async () => {
            if (dialog !== modal || confirm.disabled || confirm.hidden || !enabled()) return;
            const problem = blocked(ids);
            if (problem) return fail(problem);
            confirm.disabled = cancel.disabled = true;
            message.textContent = t('正在删除…', 'Deleting…');
            try {
              const result = await request(sessionId, ids);
              if (dialog !== modal) return;
              if (result.error) return fail(result.error);
              let text = t(`已删除“${title}”。`, `Deleted “${title}”.`);
              if (result.cacheWarning) text += t('投影缓存清理失败。', ' Projection cache cleanup failed.');
              try { await ctx.sessions.refresh(); } catch { text += t('请手动刷新会话列表。', ' Refresh the session list manually.'); }
              finish(text);
            } catch { fail('network'); }
          };
        }
        preview().catch(() => fail('network'));
      }

      function DeleteRow(props) {
        const id = props.sessionId ?? props.id;
        const menu = props.useMenuOpenState?.() ?? props.hookContext;
        const allowed = props.useSessionAccess?.(id, 'workspace/archiveSession') ?? true;
        if (!enabled() || !allowed || !id) return null;
        const onSelect = () => {
          menu?.[1]?.(false);
          const title = props.displayTitle?.trim() || props.title?.trim() || id;
          queueMicrotask(() => openDelete(id, title));
        };
        const label = t('删除会话', 'Delete session');
        const icon = h(DeleteSessionIcon);
        const attrs = { 'data-dcc-delete-session': '' };
        if (MenuItemButton) return h(MenuItemButton, { ...attrs, onSelect, danger: true, icon }, label);
        return h('button', { ...attrs, type: 'button', role: 'menuitem', className: 'dcc-delete-fallback', onClick: onSelect }, icon, label);
      }
      ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
        name: 'sidebar.workspaces.session.menu.item', id: `${NAME}.delete-session`, order: 50,
      }, DeleteRow));
      ctx.effect(() => () => {
        disposed = true;
        dialog?.close();
        dialog?.remove();
        dialog = null;
      }, `${NAME}: session deletion dialog`);
    }

    const stableVersion = /^\d+\.\d+\.\d+(?:\+[\w.-]+)?$/;
    const compareStable = (a, b) => a.split('+')[0].localeCompare(b.split('+')[0], 'en', { numeric: true });

    // 已固定提交的 Git 插件由「发现」索引提供可安装版本。索引服务是可选的。
    async function gitUpdate(pkg, market, indexes, active, unwrap) {
      const matches = [];
      let found = false;
      let failure;
      for (const { url } of indexes) {
        try {
          let offset = 0;
          let fetchedAt;
          while (active()) {
            const page = unwrap(await market.search(url, {
              text: pkg.name, sort: { kind: 'relevance' }, offset, limit: 100,
              ...(fetchedAt === undefined ? {} : { fetchedAt }),
            }));
            if (fetchedAt !== undefined && page.fetchedAt !== fetchedAt) throw new Error(isZh() ? '索引已变化，请重试' : 'Index changed, try again');
            fetchedAt = page.fetchedAt;
            // 搜索结果是模糊匹配，不能使用同名以外的条目。
            const entry = page.entries.find(item => item.name === pkg.name);
            if (entry) {
              const versions = entry.versions.filter(v => v.source?.type === 'git');
              found ||= versions.some(v => v.update === true || (v.source.commit && pkg.source?.includes(v.source.commit)));
              // update 由 DSH 验证同仓库、同子目录及更高版本。兼容性需单独检查。
              const target = versions.find(v => v.update === true && v.compatibility?.compatible === true
                && stableVersion.test(v.version)
                && /^[a-f0-9]{40}$/.test(v.source.commit) && v.install?.spec?.includes(`#${v.source.commit}`));
              if (target) matches.push(target);
              break;
            }
            if (!Number.isInteger(page.nextOffset) || page.nextOffset <= offset) break;
            offset = page.nextOffset;
          }
        } catch (error) {
          failure = error;
        }
      }
      const target = matches.sort((a, b) => compareStable(b.version, a.version))[0];
      if (target) return { to: target.version, spec: target.install.spec, registry: target.install.registry ?? null };
      if (failure) throw failure;
      return found ? null : undefined;
    }

    async function githubUpdate({ name, source, version }) {
      const res = await fetch('/api/dsh-ui-plus/github-update', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, source, version }), signal: AbortSignal.timeout(35000),
      });
      const result = await res.json();
      if (result?.status === 'changed') return result;
      if (!res.ok || !result?.status) throw new Error(result?.message || (isZh() ? '无法核验 GitHub 版本' : 'GitHub check failed'));
      return result;
    }

    /* 批量更新规则参考 Glasscomet/dsh-plugin-update-assistant 1.0.2 (MIT)。
       检查仅由工具栏点击触发。安装、兼容性校验和回滚都交给宿主。 */
    async function updatePlugins(manager, ui, market) {
      const t = (zh, en) => isZh() ? zh : en;
      const reason = (error) => String(error?.diagnostic || error?.message || error?.code || error ||
        t('未知错误', 'Unknown error')).replace(/\s+/g, ' ').slice(0, 260);
      const unwrap = (answer) => {
        if (answer?.ok !== true) throw new Error(reason(answer?.error));
        return answer.value;
      };
      ui.progress(t('检查中…', 'Checking…'));
      const bundles = unwrap(await manager.listBundles({}));
      if (!Array.isArray(bundles)) throw new Error(t('无法读取插件列表', 'Invalid plugin list'));
      // 内置包随 DSH 升级。单独安装的官方插件仍需核对配套版本。
      const candidates = bundles.filter(pkg => pkg?.installed === true && pkg.availability !== 'installation' && !pkg.optional);
      const updates = [];
      const issues = [];
      const current = [];
      const manual = [];
      let indexRequest;
      const disabledLabel = pkg => pkg.enabled === false ? t('（已停用）', ' (disabled)') : '';
      const describe = pkg => `${pkg.name || t('未知插件', 'Unknown plugin')} ${pkg.version || '—'}${disabledLabel(pkg)}`;
      async function check(pkg) {
        const { name, version, source = '', installTarget } = pkg;
        const label = describe(pkg);
        if (pkg.availability === 'missing' || !name || !version) {
          throw new Error(t('安装文件或版本信息缺失', 'Missing installation or version information'));
        }
        if (pkg.error && !pkg.update) throw new Error(reason(pkg.error));
        if (pkg.official || installTarget) {
          if (!installTarget?.version) manual.push(`${label} · ${t('请在官方插件页核对', 'Check the official plugin page')}`);
          else if (version !== installTarget.version || (source.startsWith('link:') || installTarget.spec?.startsWith('link:')) && source !== installTarget.spec) {
            manual.push(`${label} · ${t('在插件详情页切换到 DSH 配套版本', 'Use the DSH version on the plugin page')} ${installTarget.version}`);
          } else current.push(`${label} · ${t('与 DSH 匹配', 'Matches DSH')}`);
          return;
        }
        if (pkg.readOnlyReason || pkg.removable === false) {
          manual.push(`${label} · ${t('由宿主管理，无法单独更新', 'Managed by the host')}`);
          return;
        }
        const archive = /\.(?:tgz|tar\.gz)(?:[?#]|$)/i.test(source);
        const gitSource = /^(?:git[+:@]|github:|gitlab:|bitbucket:|https?:\/\/(?:github\.com\/|.*\.git(?:#|$)))/i.test(source);
        if (pkg.update === 'git' || (gitSource && !archive)) {
          const github = /^(?:github:|(?:git\+)?https:\/\/github\.com\/|git@github\.com:|(?:git\+)?ssh:\/\/git@github\.com\/)/i.test(source);
          const lookupIndex = async () => {
            if (!market || pkg.update !== 'git') return;
            indexRequest ??= Promise.resolve(market.listIndexes()).then(unwrap);
            return gitUpdate(pkg, market, await indexRequest, ui.active, unwrap);
          };
          // 索引可能滞后，即便已经匹配到安装提交，也要独立核对 GitHub。
          const [index, direct] = await Promise.allSettled([lookupIndex(), github ? githubUpdate(pkg) : undefined]);
          if (!ui.active()) return;
          const result = direct.value;
          if (result?.status === 'changed') throw new Error(t('安装来源或版本已变化，请重新检查', 'Installation changed. Check again.'));
          let target = index.value;
          if (result?.status === 'available' && pkg.update === 'git' && stableVersion.test(result.version)
              && /^[a-f0-9]{40}$/.test(result.commit) && result.spec?.includes(`#${result.commit}`)
              && (!target || compareStable(result.version, target.to) > 0)) {
            target = { to: result.version, spec: result.spec, registry: null };
          }
          if (target) {
            updates.push({ name, from: version, ...target, enabled: pkg.enabled });
          } else if (direct.status === 'rejected') {
            throw direct.reason;
          } else if (result?.status === 'current' || result?.status === 'older') {
            current.push(`${label} · ${t('GitHub 无更高版本', 'No newer GitHub version')}`);
          } else if (result?.status === 'incompatible' || result?.status === 'unstable') {
            const note = result.status === 'incompatible' ? t('与当前 DSH 或平台不兼容', 'Incompatible with DSH or platform')
              : t('预发布或已弃用', 'Prerelease or deprecated');
            current.push(`${label} · GitHub ${result.version} · ${note}`);
          } else if (result && result.status !== 'manual') {
            throw new Error(t('GitHub 包名、版本或插件声明无效', 'Invalid GitHub package, version or bundle'));
          } else if (index.status === 'rejected') {
            throw index.reason;
          } else if (target === null) {
            current.push(`${label} · ${t('Git 索引无兼容更新', 'No compatible Git update in indexes')}`);
          } else {
            const note = result?.version ? `GitHub ${result.version} · ${t('需要固定安装提交', 'Install from a pinned commit')}`
              : t('Git 来源，未找到可核验的索引版本', 'Git source without a verified index version');
            manual.push(`${label} · ${note}`);
          }
          return;
        }
        if (pkg.update !== 'registry') {
          const local = /^(?:file:|link:|\/|[a-z]:[\\/])/i.test(source);
          if (local && typeof manager.inspect === 'function') {
            const inspection = unwrap(await manager.inspect(source, {}));
            // DSH 对指向已装包的本地目录返回 already-installed，文件不存在则单列为异常。
            if (inspection?.status === 'refused' && inspection.problem !== 'already-installed') {
              throw new Error(inspection.reason || inspection.problem);
            }
          }
          const kind = archive ? t('压缩包', 'Archive')
            : local || pkg.update === 'link' ? t('本地目录', 'Local directory')
              : t('无在线更新源', 'No online update source');
          manual.push(`${label} · ${kind}`);
          return;
        }
        const list = unwrap(await manager.listVersions(name, {}));
        if (list?.status !== 'listed' || !Array.isArray(list.versions)) {
          throw new Error(list?.reason || list?.problem || t('检查失败', 'Check failed'));
        }
        // listVersions 只返回高于当前版本的版本，按新到旧排列。
        const target = list.versions.find(v => v?.bundle === true && typeof v.version === 'string' && v.version && !v.prerelease
          && v.incompatible === undefined && v.deprecated === undefined);
        if (target) updates.push({ name, from: list.installed || version, to: target.version, registry: list.registry ?? null, enabled: pkg.enabled });
        else current.push(`${label} · ${list.versions.length ? t('无兼容正式版', 'No compatible stable release') : t('已是最新', 'Up to date')}`);
      }
      let cursor = 0;
      let checked = 0;
      async function checkNext() {
        while (ui.active() && cursor < candidates.length) {
          const pkg = candidates[cursor++];
          try {
            await check(pkg);
          } catch (error) {
            issues.push(`${pkg.name || '—'} · ${reason(error)}`);
          }
          checked++;
          if (ui.active()) ui.progress(`${t('检查中', 'Checking')} ${checked}/${candidates.length}`);
        }
      }
      await Promise.all(Array.from({ length: Math.min(3, candidates.length) }, checkNext));
      if (!ui.active()) return;
      const group = (title, rows) => rows.length ? `${title} (${rows.length})\n${rows.sort().join('\n')}` : '';
      const warnings = group(t('检查失败', 'Check failed'), issues);
      const summary = t(`共检查 ${checked} 个插件，可批量更新 ${updates.length} 个`, `Checked ${checked} plugins, ${updates.length} available for batch update`);
      const report = [warnings, group(t('需手动核对或更新', 'Manual review or update'), manual),
        group(t('无可用更新', 'No updates available'), current)];
      if (!updates.length) {
        const message = candidates.length === 0 ? t('没有单独安装的插件', 'No separately installed plugins')
          : issues.length ? t('插件检查未全部成功', 'Some plugin checks failed')
            : manual.length ? t('暂无可批量更新的插件', 'No batch updates available') : t('没有可用的兼容更新', 'No compatible updates available');
        await ui.dialog(message, [summary, ...report].filter(Boolean).join('\n\n'));
        return;
      }
      // 自身热更新可能卸载当前模块，排到最后处理。
      updates.sort((a, b) => Number(a.name === NAME) - Number(b.name === NAME) || a.name.localeCompare(b.name));
      const plan = updates.map(item => {
        const source = item.spec ? `Git ${item.spec.split('#')[1].slice(0, 8)}` : 'npm';
        return `${item.name}    ${item.from} → ${item.to} · ${source}${disabledLabel(item)}`;
      }).join('\n');
      const confirmed = await ui.dialog(t(`更新 ${updates.length} 个插件？`, `Update ${updates.length} plugins?`),
        [summary, plan, ...report].filter(Boolean).join('\n\n'), t('确认更新', 'Update all'));
      if (!confirmed) return;

      let succeeded = 0;
      const restart = [];
      const failures = [];
      for (const [i, item] of updates.entries()) {
        if (!ui.active()) return;
        const { name, to, registry } = item;
        ui.progress(`${t('更新中', 'Updating')} ${i + 1}/${updates.length}`, name);
        try {
          const run = async (approvedBuilds) => {
            const requestId = globalThis.crypto?.randomUUID?.() || `dcc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            return unwrap(await manager.updateBundle(name, to, {
              registry, requestId, ...(item.spec ? { spec: item.spec } : {}), ...(approvedBuilds ? { approvedBuilds } : {}),
            }));
          };
          let result = await run();
          if (!ui.active()) return;
          const failed = change => ['failed', 'cancelled'].includes(change?.application);
          const pending = result?.result?.pendingBuilds;
          if (result?.step === 'install' && failed(result.result) && !failed(result.restore) && Array.isArray(pending)) {
            const builds = [...new Set(pending.filter(key => typeof key === 'string' && key.trim()))];
            if (builds.length) {
              const allow = await ui.dialog(t('是否允许构建脚本？', 'Allow build scripts?'),
                [`${name} → ${to}`, builds.join('\n'), t('允许后，这些包可以执行构建脚本。权限会保存在当前配置中，即使重试失败也会保留。',
                  'These packages may run build scripts. Permission stays in this profile even if the retry fails.')].join('\n\n'),
                t('允许并重试', 'Allow and retry'), t('跳过', 'Skip'));
              if (!ui.active()) return;
              if (!allow) {
                failures.push(`${name} · ${t('已跳过构建脚本授权', 'Build scripts skipped')}`);
                continue;
              }
              result = await run(builds);
            }
          }
          const change = result?.result;
          if (failed(result?.restore)) throw new Error(t('更新和回滚均失败，请在插件页检查安装状态', 'Update and rollback failed. Check the installation.'));
          if (result?.step !== 'install') {
            throw new Error(reason(change?.error || t('未完成安装，请检查插件状态', 'Installation incomplete. Check plugin status.')));
          }
          if (!['applied', 'restart-required'].includes(change?.application)) {
            throw new Error(reason(change?.error || change?.application));
          }
          succeeded++;
          if (change.application === 'restart-required') restart.push(name);
        } catch (error) {
          failures.push(`${name} · ${reason(error)}`);
        }
      }
      if (!ui.active()) return;
      await ui.dialog(t('插件更新结果', 'Plugin update results'), [
        t(`成功 ${succeeded} 个，未完成 ${failures.length} 个`, `${succeeded} succeeded, ${failures.length} incomplete`),
        restart.length && [t('重启 DSH 后生效', 'Restart DSH to apply'), ...restart].join('\n'),
        failures.join('\n'), warnings,
      ].filter(Boolean).join('\n\n'));
    }

    function installUpdateButton(ctx, getMarket) {
      const manager = ctx.remote.pluginManager;
      if (!manager || !['listBundles', 'listVersions', 'updateBundle'].every(key => typeof manager[key] === 'function')) return;
      ctx.effect(() => {
        const t = (zh, en) => isZh() ? zh : en;
        const toolbarSelector = '[data-plugin-panel] [data-plugin-toolbar]';
        let disposed = false;
        let busy = false;
        let cancelDialog;
        let refresh;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.dccUpdateAll = '';
        button.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v8m-3-3 3 3 3-3M2 10v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2"/></svg>';
        const label = document.createElement('span');
        button.append(label);
        const active = () => !disposed && document.documentElement.dataset.dccUpdates === 'on';
        const progress = (text, detail) => {
          label.textContent = text;
          button.title = detail ? `${text} · ${detail}` : text;
          button.setAttribute('aria-label', button.title);
          button.setAttribute('aria-busy', String(busy));
          button.disabled = busy || !!refresh?.disabled;
        };
        const reset = () => progress(t('一键更新', 'Update all'));

        // 原生模态框负责焦点和 Escape。所有包名、诊断和版本均按纯文本呈现。
        const dialog = (title, body, accept, dismiss) => new Promise((resolve) => {
          const modal = document.createElement('dialog');
          modal.className = 'dcc-update-dialog';
          modal.setAttribute('aria-label', title);
          const add = (parent, tag, className, text = '') => {
            const node = document.createElement(tag);
            node.className = className;
            node.textContent = text;
            parent.append(node);
            return node;
          };
          const content = add(modal, 'div', 'dcc-modal-content');
          add(content, 'div', 'dcc-modal-title', title);
          add(content, 'div', 'dcc-modal-body', body);
          const actions = add(modal, 'div', 'dcc-modal-actions');
          const finish = (confirmed) => {
            cancelDialog = undefined;
            modal.close();
            modal.remove();
            resolve(confirmed);
          };
          cancelDialog = () => finish(false);
          modal.oncancel = event => { event.preventDefault(); finish(false); };
          add(actions, 'button', 'dcc-modal-btn', dismiss || (accept ? t('取消', 'Cancel') : t('关闭', 'Close'))).onclick = cancelDialog;
          if (accept) add(actions, 'button', 'dcc-modal-btn dcc-modal-cta', accept).onclick = () => finish(true);
          document.body.append(modal);
          modal.showModal();
        });
        button.onclick = async () => {
          if (busy || !active() || refresh?.disabled) return;
          busy = true;
          try {
            await updatePlugins(manager, { active, progress, dialog }, getMarket());
          } catch (error) {
            if (active()) await dialog(t('检查更新失败', 'Update check failed'), String(error?.message || error));
          } finally {
            busy = false;
            if (!disposed) reset();
          }
        };

        // 当前宿主没有工具栏插槽。沿用刷新按钮的样式和窄屏标签类，
        // 识别结构而非翻译文本。仅在插件页挂载、重建或按钮状态变化时处理。
        const attach = () => {
          const toolbar = active() && document.querySelector(toolbarSelector);
          const next = toolbar && toolbar.querySelector('button[aria-busy][aria-label]:not([data-dcc-update-all])');
          if (!next) {
            button.remove();
            refresh = undefined;
            return;
          }
          refresh = next;
          let anchor = refresh;
          while (anchor.parentElement !== toolbar) anchor = anchor.parentElement;
          button.className = refresh.className;
          label.className = refresh.querySelector('[class*="_toolbarLabel"]')?.className || '';
          if (!busy) reset();
          if (anchor.previousElementSibling !== button) toolbar.insertBefore(button, anchor);
        };
        const observer = new MutationObserver(records => {
          for (const record of records) {
            if (record.type === 'attributes') {
              if (record.target === refresh && !busy) button.disabled = refresh.disabled;
              if (record.target === document.documentElement) attach();
              continue;
            }
            if (!active() || (refresh?.isConnected && button.isConnected)) continue;
            if (refresh || Array.from(record.addedNodes).some(node => node.nodeType === 1 &&
              (node.closest('[data-plugin-toolbar]') || (node.childElementCount && node.querySelector('[data-plugin-toolbar]'))))) {
              attach();
              break;
            }
          }
        });
        observer.observe(document.body, { childList: true, subtree: true, attributeFilter: ['disabled'] });
        observer.observe(document.documentElement, { attributeFilter: ['data-dcc-updates', 'lang'] });
        attach();
        return () => {
          disposed = true;
          observer.disconnect();
          cancelDialog?.();
          button.remove();
          button.onclick = null;
        };
      }, `${NAME}: plugin update toolbar`);
    }

    /**
     * 在输入框下方的状态行里显示账户余额，走宿主的账户接口
     * （ctx.remote.account.getBalance）。取不到就静默不显示，不影响其他功能。
     */
    function installBalancePill(ctx) {
      /* 分屏时多个输入框共享一次请求。订阅者全部离开后停止轮询。 */
      const listeners = new Set();
      let snapshot = null;
      let timer;
      let generation = 0;
      let running = false;
      let disposed = false;
      const getSnapshot = () => snapshot;
      const publish = (value) => {
        snapshot = value;
        for (const listener of listeners) listener();
      };
      const load = async (revision) => {
        let next = null;
        try {
          const res = await ctx.remote.account.getBalance({
            version: VERSION,
            locale: navigator.language || 'zh-CN',
            timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
          });
          const wallets = res?.ok && res.value?.status === 'ready' ? res.value.value : null;
          if (Array.isArray(wallets)) {
            const wallet = wallets.find((w) => w?.currency === 'CNY') || wallets[0];
            const amount = typeof wallet?.balance === 'string' && wallet.balance.trim() ? Number(wallet.balance) : NaN;
            if (Number.isFinite(amount)) next = { amount, currency: wallet.currency };
          }
        } catch {
          /* 账户不可用时清空上次结果。 */
        }
        if (revision !== generation) return;
        publish(next);
        timer = window.setTimeout(() => load(revision), 40000);
      };
      const sync = () => {
        const { dccEnabled, dccBalance } = document.documentElement.dataset;
        const active = !disposed && listeners.size > 0 && !document.hidden && dccEnabled === 'on' && dccBalance === 'on';
        if (active === running) return;
        running = active;
        generation++;
        window.clearTimeout(timer);
        if (active) void load(generation);
        else publish(null);
      };
      const subscribe = (listener) => {
        listeners.add(listener);
        sync();
        return () => {
          listeners.delete(listener);
          sync();
        };
      };
      const onPrefs = ({ detail }) => {
        sync();
        if (snapshot && (detail?.key === 'balanceDecimals' || detail?.key === 'balanceThreshold')) {
          publish({ ...snapshot });
        }
      };
      ctx.effect(() => {
        window.addEventListener('dcc-prefs-changed', onPrefs);
        document.addEventListener('visibilitychange', sync);
        return () => {
          disposed = true;
          window.removeEventListener('dcc-prefs-changed', onPrefs);
          document.removeEventListener('visibilitychange', sync);
          sync();
        };
      }, `${NAME}: balance polling`);

      function BalancePill() {
        const balance = React.useSyncExternalStore(subscribe, getSnapshot);
        if (!balance) return null;
        const prefs = readPrefs();
        const digits = Number(prefs.balanceDecimals);
        const decimals = Number.isInteger(digits) && digits >= 2 && digits <= 6 ? digits : 2;
        const { amount, currency } = balance;
        const symbol = currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : `${currency || ''} `;
        return h('span', { className: 'dcc-balance' },
          h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'aria-hidden': true },
            h('rect', { x: 1.5, y: 4, width: 13, height: 9, rx: 2.5 }),
            h('path', { d: 'M1.5 7.2h13' }),
            h('circle', { cx: 11.6, cy: 9.8, r: 0.9, fill: 'currentColor', stroke: 'none' })),
          isZh() ? '余额' : 'Balance',
          h('span', { 'data-low': amount < Number(prefs.balanceThreshold) }, `${symbol}${amount.toFixed(decimals)}`));
      }

      ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
        name: 'conversation.composer.dock', id: `${NAME}.balance`, order: 2,
      }, BalancePill));
    }



    /**
     * 导航折叠：在面板列表下方放一个自绘箭头，点击切换展开/收起。
     * 收起时只保留前两项——克隆出来的「新会话」和「插件」，
     * 其余面板项用 max-height 裁掉，过渡曲线与工作区文件夹一致。
     */
    function installNavToggle() {
      const findNav = () => document.querySelector('nav[class*="_panelList"]');
      let btn = null;
      let observer = null;
      let timer = null;

      const sync = () => {
        if (btn === null) return;
        /* 开关关掉时撤掉箭头并强制展开，导航回到宿主原样 */
        if (document.documentElement.dataset.dccEnabled !== 'on' || document.documentElement.dataset.dccCollapse !== 'on') {
          btn.remove();
          btn = null;
          document.documentElement.dataset.dccNav = 'expanded';
          return;
        }
        const nav = findNav();
        if (nav === null) return;
        const items = Array.from(nav.children);
        btn.style.display = items.length > 2 ? '' : 'none';
        if (items.length > 0) {
          const gap = parseFloat(window.getComputedStyle(nav).rowGap) || 0;
          /* 有克隆行时保留「新会话 + 插件」两项；
             用原版新会话时（nav 里没有克隆行）只保留「插件」一项。 */
          const keep = nav.querySelector('[data-dcc-newrow]') !== null ? 2 : 1;
          let collapsed = 0;
          let full = 0;
          for (let i = 0; i < items.length; i += 1) {
            const h = items[i].getBoundingClientRect().height;
            full += h;
            if (i < keep) collapsed += h;
          }
          full += gap * Math.max(0, items.length - 1);
          if (items.length > 1) collapsed += gap * keep;
          nav.style.setProperty('--dcc-nav-collapsed-height', `${Math.ceil(collapsed)}px`);
          nav.style.setProperty('--dcc-nav-expanded-height', `${Math.ceil(full)}px`);
        }
        const isCollapsed = document.documentElement.dataset.dccNav === 'collapsed';
        const label = isCollapsed ? (isZh() ? '展开导航' : 'Expand navigation') : (isZh() ? '收起导航' : 'Collapse navigation');
        btn.setAttribute('aria-label', label);
        btn.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
        btn.title = label;
      };

      const build = (nav) => {
        if (btn !== null) btn.remove();
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dcc-nav-toggle';
        btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true">'
          + '<path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.6"'
          + ' stroke-linecap="round" stroke-linejoin="round"/></svg>';
        btn.addEventListener('click', () => {
          const root = document.documentElement;
          const next = root.dataset.dccNav === 'collapsed' ? 'expanded' : 'collapsed';
          root.dataset.dccNav = next;
          sync();
        });
        nav.parentElement.insertBefore(btn, nav.nextSibling);
        sync();
      };

      const ensure = () => {
        if (document.documentElement.dataset.dccCollapse !== 'on') {
          if (btn !== null) {
            btn.remove();
            btn = null;
          }
          document.documentElement.dataset.dccNav = 'expanded';
          return;
        }
        const nav = findNav();
        if (nav === null || nav.parentElement === null) return;
        if (btn !== null && btn.isConnected && btn.previousElementSibling === nav) {
          sync();
          return;
        }
        build(nav);
      };

      const schedule = () => {
        if (timer !== null) return;
        timer = window.setTimeout(() => {
          timer = null;
          ensure();
        }, 400);
      };

      /* 默认收起，且不写任何持久化存储：每次加载都从收起态开始，
         用户当次会话里展开只影响当前页面。 */
      if (document.documentElement.dataset.dccNav === undefined) {
        document.documentElement.dataset.dccNav = 'collapsed';
      }
      ensure();
      observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });
      /* 新会话克隆行增删会改变「折叠时保留几项」，要立刻重算高度 */
      const onNewSessionPref = () => ensure();
      window.addEventListener('dcc-newsession-pref', onNewSessionPref);
      /* 导航折叠开关本身切换后也要立刻重算，否则箭头和布局要等 400ms 防抖 */
      const onNavPref = (event) => {
        if (event.detail && event.detail.key === 'navCollapse') {
          /* 重新打开导航折叠时，默认回到收起状态——
             否则会沿用上一次的展开状态，看起来像开关没生效。 */
          if (document.documentElement.dataset.dccCollapse === 'on') {
            document.documentElement.dataset.dccNav = 'collapsed';
          }
          window.setTimeout(() => ensure(), 0);
        }
      };
      window.addEventListener('dcc-prefs-changed', onNavPref);

      return () => {
        window.removeEventListener('dcc-newsession-pref', onNewSessionPref);
        window.removeEventListener('dcc-prefs-changed', onNavPref);
        observer.disconnect();
        if (timer !== null) clearTimeout(timer);
        if (btn !== null) btn.remove();
        delete document.documentElement.dataset.dccNav;
      };
    }

    /**
     * 菜单从点击处缩放展开。CSS 负责动画，这里只把「最后一次指针位置」
     * 换算成菜单内的相对坐标写进变量，让缩放的锚点落在点下去的地方。
     */
    function installMenuOrigin() {
      let lastX = 0;
      let lastY = 0;
      let observer = null;
      /* 每出现一个新菜单就递增编号，用来判断「谁是最后出现的」。
         不能用 DOM 顺序：子菜单是 portal 节点，先出现的可能排在后面。 */
      let seq = 0;

      const onDown = (event) => {
        lastX = event.clientX;
        lastY = event.clientY;
      };

      const mark = () => {
        const menus = document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"]');
        for (let i = 0; i < menus.length; i += 1) {
          const menu = menus[i];
          if (menu.hasAttribute('data-dcc-menu-seq')) continue;
          seq += 1;
          menu.setAttribute('data-dcc-menu-seq', String(seq));
          if (document.documentElement.dataset.dccEnabled !== 'on') continue;
          if (document.documentElement.dataset.dccTransition !== 'on') continue;
          const rect = menu.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) continue;
          const x = Math.min(1, Math.max(0, (lastX - rect.left) / rect.width));
          const y = Math.min(1, Math.max(0, (lastY - rect.top) / rect.height));
          menu.style.setProperty('--dcc-menu-origin', `${Math.round(x * 100)}% ${Math.round(y * 100)}%`);
        }
      };

      window.addEventListener('pointerdown', onDown, true);
      observer = new MutationObserver(mark);
      observer.observe(document.body, { childList: true, subtree: true });
      mark();

      return () => {
        observer.disconnect();
        window.removeEventListener('pointerdown', onDown, true);
      };
    }

    /**
     * 对话框没有关闭阶段（open 为 false 时整个 portal 直接卸载），
     * 所以退场动画只能靠「卸载瞬间克隆一份快照、覆盖在原位播完再删」。
     * 原节点照常卸载，不干扰 React 状态。
     */
    function installDialogExit() {
      let observer = null;
      /* 节点被移除时再量尺寸已经晚了——脱离文档的元素 rect 全是 0。
         所以对话框一出现就把位置记下来，移除时直接取这份快照。 */
      const rects = new WeakMap();

      const remember = (root) => {
        if (root.hasAttribute('data-dcc-dialog-clone')) return;
        const dialog = root.matches('[role="dialog"]') ? root : root.querySelector('[role="dialog"]');
        if (dialog === null || rects.has(dialog)) return;
        const rect = dialog.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) rects.set(dialog, rect);
      };

      const playExit = (dialog) => {
        if (document.documentElement.dataset.dccEnabled !== 'on') return;
        if (document.documentElement.dataset.dccTransition !== 'on') return;
        /* 快照自己也是 role="dialog"，不排除的话它的移除会再触发一轮快照，无限循环 */
        /* 标记打在克隆的遮罩层上，卡片只是它的子孙，所以用 closest 向上找 */
        if (dialog.closest('[data-dcc-dialog-clone]') !== null) return;
        if (!rects.has(dialog)) return;
        /* 卡片本身是 position: relative，靠父级（fixed + flex）居中。
           所以克隆父级整层、保持它的定位不动，只把动画加在卡片上——
           卡片一旦被单独提出来改成 fixed，就会脱离这层居中上下文。 */
        const overlay = dialog.parentElement;
        const source = overlay !== null && overlay !== document.body ? overlay : dialog;
        const clone = source.cloneNode(true);
        clone.removeAttribute('data-dcc-menu-seq');
        clone.setAttribute('data-dcc-dialog-clone', '');
        clone.style.zIndex = '2147483000';
        clone.style.pointerEvents = 'none';
        /* 禁用模糊时弹层是不透明底，得用不带背景色的那组关键帧，
           否则快照会从实底渐变到兜底色，看起来就是退场时变色。 */
        const exitAnim = document.documentElement.dataset.dccMenuBlur === 'on'
          ? 'dcc-plain-out'
          : 'dcc-menu-out';
        /* 整层统一淡出：这样压暗层和卡片一定同步，不依赖 mask 的类名是否命中 */
        /* 必须带 important：CSS 里的入场动画是 !important 的，
           内联样式不加同级就盖不过去，退场会反着放成入场。 */
        clone.style.setProperty('animation', 'dcc-fade-out .2s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1)) forwards', 'important');
        /* 卡片在这之上再加缩放 */
        const inner = clone.querySelector('[role="dialog"]');
        if (inner !== null) {
          inner.style.setProperty('animation', `${exitAnim} .2s var(--ds-ease-in-out, cubic-bezier(.4, 0, .2, 1)) forwards`, 'important');
        }
        document.body.appendChild(clone);
        window.setTimeout(() => clone.remove(), 300);
      };

      observer = new MutationObserver((records) => {
        for (let i = 0; i < records.length; i += 1) {
          const added = records[i].addedNodes;
          for (let j = 0; j < added.length; j += 1) {
            const node = added[j];
            if (node instanceof Element) remember(node);
          }
          const removed = records[i].removedNodes;
          for (let j = 0; j < removed.length; j += 1) {
            const node = removed[j];
            if (!(node instanceof Element)) continue;
            const dialog = node.matches('[role="dialog"]')
              ? node
              : node.querySelector('[role="dialog"]');
            if (dialog !== null) playExit(dialog);
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });

      return () => observer.disconnect();
    }

    /**
     * 启动遮罩：宿主的加载页退场、应用界面渲染出来之后，本插件注入的样式
     * 还要再落一次，中间能看到一次布局跳变。这里等界面真正出现（侧栏根节点
     * 就位且有尺寸）后盖 500ms 再淡出。
     */
    function installBootCover(prefs) {
      if (!prefs.enabled) return () => {};
      let cover = null;
      let themeObserver = null;
      let bootObserver = null;
      let readyTimer = 0;
      const deadline = Date.now() + 10000;
      let fadeTimer = 0;
      let removeTimer = 0;
      let disposed = false;

      const ready = () => {
        const sidebar = document.querySelector('[class*="_root"]:has(nav[class*="_panelList"])');
        if (sidebar === null) return false;
        const rect = sidebar.getBoundingClientRect();
        return rect.width > 100 && rect.height > 100;
      };

      const wait = () => {
        /* 侧栏可能一直隐藏，超时后不再扫描，也不在用户操作中途补遮罩。 */
        if (disposed || Date.now() >= deadline) return;
        if (!ready()) {
          readyTimer = window.setTimeout(wait, 100);
          return;
        }
        makeCover();
      };

      const makeCover = () => {
        if (disposed || cover !== null) return;
        cover = document.createElement('div');
        cover.className = 'dcc-boot-cover';
        const applyTheme = () => {
          if (cover === null) return;
          const dark = document.body.hasAttribute('data-ds-dark-theme')
            || document.documentElement.hasAttribute('data-ds-dark-theme');
          cover.style.backgroundColor = dark ? '#151517' : '#ffffff';
        };
        applyTheme();
        themeObserver = new MutationObserver(applyTheme);
        themeObserver.observe(document.body, {
          attributes: true,
          attributeFilter: ['data-ds-dark-theme', 'class'],
        });
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-ds-dark-theme', 'class'],
        });
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 23.16 17.04');
        svg.setAttribute('class', 'dcc-boot-fish');
        svg.setAttribute('aria-hidden', 'true');
        const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        shape.setAttribute('d', FISH_LOGO_PATH);
        /* 直接按主题写死填充色，不依赖 CSS 选择器：
           之前靠 body:not([...]) 反色，浅色下没生效就会变成白鱼压在白底上。 */
        const darkNow = document.body.hasAttribute('data-ds-dark-theme')
          || document.documentElement.hasAttribute('data-ds-dark-theme');
        shape.setAttribute('fill', darkNow ? '#ffffff' : '#000000');
        svg.appendChild(shape);
        cover.appendChild(svg);
        document.documentElement.appendChild(cover);
        fadeTimer = window.setTimeout(() => {
          if (cover === null) return;
          cover.classList.add('dcc-boot-cover-out');
          removeTimer = window.setTimeout(() => {
            if (themeObserver !== null) {
              themeObserver.disconnect();
              themeObserver = null;
            }
            if (cover !== null) cover.remove();
            cover = null;
          }, 320);
        }, 500);
      };

      /* 宿主的加载页是 [data-dsh-boot]。它一被移除就立刻盖遮罩——
         MutationObserver 的回调在同一轮微任务里跑，赶在浏览器绘制之前，
         所以中间不会露出没有样式的那一帧。 */
      const hasBoot = () => document.querySelector('[data-dsh-boot]') !== null;
      if (hasBoot()) {
        bootObserver = new MutationObserver(() => {
          if (hasBoot()) return;
          bootObserver.disconnect();
          bootObserver = null;
          makeCover();
        });
        bootObserver.observe(document.body, { childList: true, subtree: true });
      } else {
        /* 插件加载得比加载页还晚，那就等界面就绪 */
        wait();
      }

      return () => {
        disposed = true;
        if (bootObserver !== null) bootObserver.disconnect();
        if (themeObserver !== null) themeObserver.disconnect();
        window.clearTimeout(readyTimer);
        window.clearTimeout(fadeTimer);
        window.clearTimeout(removeTimer);
        if (cover !== null) cover.remove();
      };
    }

    /* 侧栏 Logo 那条鲸鱼（与宿主同一份 path），遮罩中心会用到 */
    const FISH_LOGO_PATH = 'M22.9168 1.43018C22.6713 1.31018 22.5658 1.53918 22.4223 1.65519C22.3733 1.69269 22.3318 1.74169 22.2903 1.78669C21.9317 2.1697 21.5127 2.42121 20.9657 2.39121C20.1657 2.34621 19.4827 2.59771 18.8787 3.20973C18.7502 2.45521 18.3236 2.0047 17.6746 1.71569C17.3351 1.56568 16.9916 1.41518 16.7536 1.08867C16.5876 0.856163 16.5421 0.597155 16.4591 0.341647C16.4061 0.187643 16.3536 0.0301382 16.1761 0.00363739C15.9836 -0.0263635 15.9081 0.135141 15.8326 0.270145C15.5306 0.822162 15.4136 1.43018 15.4251 2.0462C15.4516 3.43174 16.0366 4.53527 17.1991 5.3203C17.3311 5.4103 17.3651 5.5003 17.3236 5.63181C17.2441 5.90231 17.1501 6.16482 17.0671 6.43533C17.0141 6.60784 16.9351 6.64584 16.7501 6.57033C16.1121 6.30383 15.5611 5.90931 15.074 5.4328C14.2475 4.63328 13.5 3.75075 12.568 3.05973C12.349 2.89822 12.13 2.74822 11.9034 2.60522C10.9524 1.68169 12.028 0.923165 12.277 0.833162C12.5375 0.739159 12.3675 0.41615 11.5259 0.42015C10.6844 0.42365 9.91439 0.705658 8.93286 1.08117C8.78935 1.13767 8.63835 1.17867 8.48384 1.21267C7.59332 1.04367 6.66829 1.00617 5.70226 1.11517C3.88321 1.31768 2.43016 2.1777 1.36213 3.64575C0.0790928 5.4103 -0.222916 7.41536 0.146595 9.50642C0.535106 11.7105 1.66014 13.535 3.38869 14.9616C5.18125 16.4406 7.24581 17.1657 9.60138 17.0266C11.0319 16.9441 12.6245 16.7526 14.421 15.2321C14.874 15.4576 15.3496 15.5476 16.1381 15.6151C16.7456 15.6716 17.3306 15.5851 17.7836 15.4911C18.4931 15.3411 18.4441 14.6841 18.1876 14.5636C16.1081 13.595 16.5646 13.9891 16.1496 13.67C17.2061 12.42 18.8202 10.1979 19.3182 7.17235C19.3672 6.83834 19.4297 6.36783 19.4222 6.09732C19.4182 5.93231 19.4562 5.86831 19.6447 5.84931C20.1657 5.78931 20.6712 5.64681 21.1357 5.3913C22.4833 4.65528 23.0268 3.44624 23.1548 1.9972C23.1738 1.77569 23.1508 1.54668 22.9168 1.43018ZM11.1749 14.4736C9.15936 12.889 8.18184 12.3675 7.77832 12.39C7.40081 12.4125 7.46881 12.8445 7.55182 13.126C7.63882 13.404 7.75182 13.5955 7.91033 13.8396C8.01983 14.0011 8.09533 14.2411 7.80083 14.4216C7.15181 14.8231 6.02327 14.2866 5.97027 14.2601C4.65673 13.4865 3.5587 12.4655 2.78467 11.069C2.03715 9.72493 1.60314 8.28289 1.53164 6.74384C1.51264 6.37233 1.62214 6.24082 1.99215 6.17332C2.47916 6.08332 2.98118 6.06432 3.46769 6.13582C5.52476 6.43633 7.27581 7.35586 8.74385 8.8129C9.58188 9.64243 10.2159 10.634 10.8689 11.6025C11.5634 12.631 12.3105 13.611 13.262 14.4146C13.598 14.6961 13.866 14.9101 14.1225 15.0681C13.349 15.1546 12.058 15.1731 11.1749 14.4746L11.1749 14.4736ZM12.141 8.25988C12.141 8.09488 12.273 7.96338 12.439 7.96338C12.4765 7.96338 12.5105 7.97088 12.541 7.98188C12.5825 7.99688 12.6205 8.01938 12.6505 8.05338C12.7035 8.10588 12.7335 8.18088 12.7335 8.25988C12.7335 8.42489 12.6015 8.55639 12.4355 8.55639C12.2695 8.55639 12.141 8.42489 12.141 8.25988ZM15.1415 9.79893C14.949 9.87793 14.7565 9.94544 14.5715 9.95294C14.2845 9.96794 13.9715 9.85143 13.8015 9.70893C13.5375 9.48742 13.3485 9.36342 13.2695 8.97691C13.2355 8.8119 13.2545 8.55639 13.2845 8.40989C13.3525 8.09438 13.277 7.89187 13.0545 7.70787C12.8735 7.55786 12.643 7.51636 12.39 7.51636C12.2955 7.51636 12.209 7.47486 12.1445 7.44136C12.039 7.38886 11.9519 7.25735 12.035 7.09585C12.0615 7.04335 12.19 6.91584 12.22 6.89334C12.5635 6.69784 12.9595 6.76184 13.326 6.90834C13.6655 7.04735 13.9225 7.30236 14.292 7.66287C14.6695 8.09838 14.7375 8.21838 14.9525 8.54539C15.1225 8.8009 15.277 9.06341 15.3831 9.36392C15.4471 9.55142 15.3641 9.70493 15.1415 9.79893Z';

    function Switch(props) {
      return h('label', { className: 'dcc-switch' },
        h('input', {
          type: 'checkbox',
          className: 'dcc-input',
          checked: props.checked,
          disabled: props.disabled,
          onChange: (event) => props.onChange(event.target.checked),
          'aria-label': props.title,
        }),
        h('span', { className: 'dcc-track', 'aria-hidden': true },
          h('span', { className: 'dcc-thumb' })));
    }

    function WidthRow({ title, value, active, disabled, onChange }) {
      const label = `${value}%`;
      return h('label', { className: 'dcc-row dcc-width-row' },
        h('span', { className: 'dcc-row-title' }, title),
        h('span', { className: 'dcc-width-value' }, active ? label : `${isZh() ? '预设' : 'Preset'} ${label}`),
        h('div', { className: 'dcc-width-scale' },
          h('input', {
            type: 'range', min: 0, max: 100, step: 1, value, disabled,
            className: 'dcc-width-range', style: { '--dcc-progress': label },
            'aria-label': title, 'aria-valuemin': 60, 'aria-valuetext': label,
            onChange: (event) => {
              const next = clampWidth(event.target.valueAsNumber);
              event.target.value = String(next);
              onChange(next);
            },
          }),
          ...[0, 60, 100].map((n) => h('span', { key: n, 'aria-hidden': true }, `${n}%`))));
    }

    function Row(props) {
      return h('div', { className: props.disabled ? 'dcc-row dcc-row-disabled' : 'dcc-row' },
        h('div', { className: 'dcc-row-text' },
          h('div', { className: 'dcc-row-title' }, props.title),
          props.desc ? h('div', { className: 'dcc-row-desc' }, props.desc) : null),
        h(Switch, {
          checked: props.checked,
          disabled: props.disabled,
          onChange: props.disabled ? () => {} : props.onChange,
          title: props.title,
        }));
    }

    /* 纯告知行：右侧没有任何控件，内容按纯文本渲染（换行由 pre-line 处理） */
    function InfoRow(props) {
      return h('div', { className: 'dcc-row dcc-row-info' },
        h('div', { className: 'dcc-row-text' },
          h('div', { className: 'dcc-row-title' }, props.title),
          h('div', { className: 'dcc-row-desc' }, props.desc)));
    }

    /* 右侧是按钮而不是开关的行：用于「重载前端界面」这类一次性操作 */
    function ActionRow(props) {
      return h('div', { className: 'dcc-row' },
        h('div', { className: 'dcc-row-text' },
          h('div', { className: 'dcc-row-title' }, props.title),
          props.desc ? h('div', { className: 'dcc-row-desc' }, props.desc) : null),
        h('button', {
          type: 'button',
          className: 'dcc-action',
          onClick: props.onClick,
        }, props.label));
    }

    function windowsDesktop() {
      return typeof window !== 'undefined' && !!window.dshDesktop &&
        (document.documentElement.hasAttribute('data-windows-titlebar') || /^(win32|windows)$/i.test(document.documentElement.dataset.platform || '') || /^Win/i.test(navigator.platform || ''));
    }

    async function windowCommand(action, prefs) {
      try {
        const response = await fetch('/api/dsh-ui-plus/window-memory', {
          method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, options: {
            position: prefs.windowPosition, size: prefs.windowSize,
            maximized: prefs.windowMaximized, display: prefs.windowDisplay,
          } }),
        });
        return response.ok ? await response.json() : { error: 'unavailable' };
      } catch { return { error: 'unavailable' }; }
    }

    function WindowPanel({ prefs, update, zh }) {
      const t = (cn, en) => zh ? cn : en;
      const [status, setStatus] = React.useState({});
      const [busy, setBusy] = React.useState(false);
      const active = prefs.enabled && prefs.windowMemory;
      const revision = React.useRef(0);
      async function run(action) {
        const id = ++revision.current;
        setBusy(true);
        let result = await windowCommand(action, prefs);
        if (id !== revision.current) return;
        if (!result.error && (action === 'restore' || action === 'reset')) {
          await new Promise(resolve => window.setTimeout(resolve, 650));
          if (id !== revision.current) return;
          result = await windowCommand('status', prefs);
        }
        if (id !== revision.current) return;
        setStatus({ ...result, action });
        setBusy(false);
      }
      React.useEffect(() => {
        if (active) void run('sync');
        else { setBusy(false); setStatus({}); }
        return () => { revision.current++; };
      }, [active, prefs.windowPosition, prefs.windowSize, prefs.windowMaximized, prefs.windowDisplay]);
      const { error, state, action } = status;
      const errors = {
        conflict: t('独立版窗口记忆仍在运行。请先在独立版设置中关闭守护，再点击刷新。', 'Turn off the standalone window keeper in its settings, then refresh.'),
        waiting: t('等待主窗口显示。', 'Waiting for the main window.'),
        busy: t('窗口正在调整，请稍后再试。', 'The window is moving. Try again shortly.'),
        empty: t('尚无有效记录，请先保存窗口。', 'Save a window before restoring it.'),
        storage: t('无法读写窗口记录，请检查本地应用数据目录。', 'Cannot access local window data.'),
        koffi: t('当前桌面版未提供可用的 Koffi。', 'Koffi is unavailable in this desktop build.'),
        restore: t('恢复后的位置或大小与预期不符，请重新检查。', 'Restored bounds differ from the saved layout.'),
      };
      const labels = {
        save: t('已保存', 'Saved'), restore: t('已恢复', 'Restored'), reset: t('已居中重置', 'Reset and centered'),
      };
      const toggle = (key, title, desc) => h(Row, {
        title, desc, checked: prefs[key], disabled: !prefs.enabled || (key !== 'windowMemory' && !active),
        onChange: update(key),
      });
      const button = (key, label) => h('button', {
        type: 'button', className: 'dcc-action', disabled: busy || (key !== 'status' && !status.running), onClick: () => run(key),
      }, label);
      return h('div', { className: 'dcc-group dcc-window-memory' },
        h('div', { className: 'dcc-group-title' }, t('窗口记忆', 'Window memory')),
        toggle('windowMemory', t('启用窗口记忆', 'Remember window layout'),
          t('自动保存窗口变化，下次打开 DSH 时恢复。首次启用会尝试导入独立版的记录。', 'Save changes and restore on startup. Existing Window Keeper bounds are imported on first use.')),
        toggle('windowPosition', t('记住窗口位置', 'Restore position')),
        toggle('windowSize', t('记住窗口大小', 'Restore size')),
        toggle('windowMaximized', t('记住最大化状态', 'Restore maximized state')),
        toggle('windowDisplay', t('记住所在显示器', 'Restore display')),
        active && h('div', { className: 'dcc-window-status', role: error ? 'alert' : 'status' },
          busy ? t('正在处理…', 'Working…') : error ? errors[error] || t('窗口服务不可用，请重启 DSH 或检查桌面版兼容性。', 'Window service unavailable. Restart DSH or check desktop compatibility.')
            : state ? [labels[action] || t('监听中', 'Listening'), `${state.width} × ${state.height}`, `X ${state.x}  Y ${state.y}`,
              state.maximized ? t('最大化', 'Maximized') : t('普通窗口', 'Normal'), state.screen?.name?.split('\\').pop()].filter(Boolean).join(' · ') : ''),
        active && h('div', { className: 'dcc-window-controls' },
          button('save', t('保存当前窗口', 'Save window')), button('restore', t('立即恢复', 'Restore now')),
          button('reset', t('居中重置', 'Reset and center')), button('status', t('刷新', 'Refresh'))));
    }

    async function executionHostCommand(action) {
      const response = await fetch('/api/dsh-ui-plus/execution-host', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.ok !== true) {
        throw new Error(result?.error || (isZh() ? '无法连接 DSH 主进程' : 'Could not reach the DSH host'));
      }
      return result;
    }

    function ExperimentalEnvPanel({ prefs, zh }) {
      const t = (cn, en) => zh ? cn : en;
      const [state, setState] = React.useState({ phase: 'checking' });
      const [busy, setBusy] = React.useState(false);
      const revision = React.useRef(0);
      const active = prefs.enabled && prefs.experimentalExecHost;
      const errorText = error => error?.message || String(error || t('未知错误', 'Unknown error'));
      async function check() {
        const id = ++revision.current;
        setState({ phase: 'checking' });
        try {
          const result = await executionHostCommand('check');
          if (id !== revision.current) return;
          setState({ phase: 'ready', data: result });
        } catch (error) {
          if (id !== revision.current) return;
          setState({ phase: 'error', error: errorText(error) });
        }
      }
      async function install() {
        if (busy) return;
        const id = ++revision.current;
        setBusy(true);
        setState({ phase: 'installing' });
        try {
          const result = await executionHostCommand('install');
          if (id !== revision.current) return;
          const note = result.restart
            ? t('已启用，请重启 DSH 使扩展生效。', 'Enabled. Restart DSH to apply.')
            : result.wslEnv?.skipped
              ? t('已启用 Execution Host；未找到 dsh-plugin-wsl-env，已跳过。', 'Execution Host enabled; dsh-plugin-wsl-env was not found and was skipped.')
              : result.wslEnv?.error
                ? t(`Execution Host 已启用；dsh-plugin-wsl-env 安装失败：${result.wslEnv.error}`, `Execution Host enabled; dsh-plugin-wsl-env failed: ${result.wslEnv.error}`)
                : t('已完成。', 'Done.');
          setState({ phase: 'ready', data: result.status, note });
        } catch (error) {
          if (id !== revision.current) return;
          setState({ phase: 'error', error: errorText(error) });
        } finally {
          if (id === revision.current) setBusy(false);
        }
      }
      React.useEffect(() => {
        if (active) void check();
        else { setBusy(false); setState({ phase: 'checking' }); }
        return () => { revision.current++; };
      }, [active]);
      if (!active) return null;
      const data = state.data;
      const exec = data?.executionHost;
      const wsl = data?.wslEnv;
      const execReady = exec?.enabled === true && !exec.error;
      const wslReady = wsl?.enabled === true && !wsl.error;
      const execLabel = !exec ? t('未知', 'Unknown')
        : exec.enabled ? (exec.error ? t(`已开启，但存在错误：${exec.error}`, `Enabled with an error: ${exec.error}`) : t('已开启', 'Enabled'))
          : exec.installed || exec.availability === 'installation' ? t('未开启（已安装，可启用）', 'Disabled (installed)') : t('未安装', 'Not installed');
      const wslLabel = !wsl ? t('未知', 'Unknown')
        : wsl.enabled ? (wsl.error ? t(`已安装但启用失败：${wsl.error}`, `Installed but failed to enable: ${wsl.error}`) : t('已安装并启用', 'Installed and enabled'))
          : wsl.installed ? t('已安装，未启用', 'Installed but disabled') : t('未安装', 'Not installed');
      const needsInstall = !execReady || !wslReady;
      return h('div', { className: 'dcc-env-status' },
        state.phase === 'checking' && h('div', null, t('正在检查 Execution Host…', 'Checking Execution Host…')),
        state.phase === 'installing' && h('div', null, t('正在安装并启用扩展，请稍候…', 'Installing and enabling extensions…')),
        state.phase === 'error' && h('div', { role: 'alert' }, t(`检查或安装失败：${state.error}`, `Check or installation failed: ${state.error}`)),
        data && h('div', null, `Execution Host：${execLabel}`),
        data && h('div', null, `dsh-plugin-wsl-env：${wslLabel}`),
        state.note && h('div', null, state.note),
        h('div', { className: 'dcc-window-controls' },
          needsInstall && state.phase !== 'checking' && h('button', {
            type: 'button', className: 'dcc-action', disabled: busy,
            onClick: () => void install(),
          }, !execReady
            ? t('安装并启用 Execution Host', 'Install and enable Execution Host')
            : t('安装并启用 dsh-plugin-wsl-env', 'Install and enable dsh-plugin-wsl-env')),
          h('button', {
            type: 'button', className: 'dcc-action', disabled: busy,
            onClick: () => void check(),
          }, t('重新检查', 'Check again'))));
    }

    function Section() {
      const [prefs, setPrefs] = React.useState(readPrefs);
      const [confirmReset, setConfirmReset] = React.useState(false);
      const zh = isZh();
      /* 重置全部设置：写回默认值后重载，避免残留的 DOM 与属性状态 */
      const resetPrefs = () => {
        const next = { ...DEFAULTS };
        savePrefs(next);
        if (windowsDesktop() && prefs.windowMemory) void windowCommand('stop', next).then(() => window.location.reload());
        else if (typeof window !== 'undefined') window.location.reload();
      };
      const resize = (key) => (value) => {
        if (prefs.percentWidths && prefs[key] === value) return;
        const next = { ...prefs, percentWidths: true, [key]: value };
        setPrefs(next);
        savePrefs(next, true);
      };
      const update = (key) => (value) => {
        if (windowsDesktop() && !value && (key === 'windowMemory' || (key === 'enabled' && prefs.windowMemory))) {
          void windowCommand('stop', prefs);
        }
        setPrefs((current) => {
          const next = { ...current, [key]: value };
          savePrefs(next);
          return next;
        });
        /* 「统一新会话按钮样式」切换后要立刻重建克隆行。
           延后一拍再发：属性由 applyPrefs 在下一次渲染里写入，
           事件如果先到，ensure 读到的还是旧值，看起来就像没反应。 */
        if (key === 'invertNewSession' && typeof window !== 'undefined') {
          window.setTimeout(() => {
            window.dispatchEvent(new Event('dcc-newsession-pref'));
          }, 0);
        }
        /* 其余需要重建 DOM 的开关统一走这个事件，各模块只处理自己关心的 key。
           同样延后一拍，等 applyPrefs 把属性写进 html。 */
        if (typeof window !== 'undefined') {
          window.setTimeout(() => {
            window.dispatchEvent(new CustomEvent('dcc-prefs-changed', { detail: { key } }));
          }, 0);
        }
        /* 总开关切换会整体改变已注入的 DOM 与样式，重载一次前端最干净。
           偏好此时已经写进存储，重载后会按新状态重建。 */
        if (key === 'enabled' && typeof window !== 'undefined') {
          window.setTimeout(() => window.location.reload(), 60);
        }
      };
      return h('div', { className: 'dcc-page' },
        h('div', { className: 'dcc-title' }, settingsLabel()),
        h('p', { className: 'dcc-intro' },
          zh ? '按需调整外观、会话宽度和导航，管理余额显示、会话删除和插件更新。Windows 桌面版还可记住窗口布局。' : 'Customize appearance, conversation width, navigation, balances, session deletion and plugin updates. On Windows desktop, you can also restore your window layout.'),
        /* 无组名的操作区：总开关 + 重载前端界面 */
        h('div', { className: 'dcc-group dcc-primary' },
          h(Row, {
            title: zh ? '总开关' : 'Master switch',
            desc: zh ? '关闭后将禁用全部修改，包括始终启用的基础改进。\n打开和关闭会重载前端界面，不影响正在运行的任务。' : 'Turning it off disables every change, including the always-on base fixes.\nToggling it reloads the UI; running tasks are not affected.',
            checked: prefs.enabled,
            onChange: update('enabled'),
          }),
          h(ActionRow, {
            title: zh ? '重载前端界面' : 'Reload the UI',
            desc: zh ? '调整本插件的设置后建议执行一次。使用了其他修改前端界面类的插件，也可以在此处重载。\n不会影响正在运行的任务。' : 'Recommended after changing this plugin settings. Also reloads other UI-modifying plugins.\nRunning tasks are not affected.',
            label: zh ? '重载' : 'Reload',
            onClick: () => { window.location.reload(); },
          })),
        windowsDesktop() && h(WindowPanel, { prefs, update, zh }),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '外观' : 'Appearance'),
          h(Row, {
            title: zh ? '减小圆角与间距' : 'Smaller radii and spacing',
            desc: zh ? '缩小全局圆角、缩小侧栏部分字号、收紧间距，使界面更高效。' : 'Smaller global radii, smaller sidebar type and tighter spacing, for a more efficient interface.',
            checked: prefs.radiusDensity,
            onChange: update('radiusDensity'),
          }),
          h(Row, {
            title: zh ? '降低深色模式文字亮度' : 'Soften dark-mode text',
            desc: zh ? '略微降低深色模式文字亮度，避免纯白文字过于刺眼。' : 'Slightly dims text in dark mode so pure white is less harsh.',
            checked: prefs.softenDarkText,
            onChange: update('softenDarkText'),
          }),
          h(Row, {
            title: zh ? '为菜单和窗口添加动画' : 'Animate menus and dialogs',
            desc: zh ? '为菜单添加更流畅的出现和消失动画。部分菜单由于底层限制无法添加消失动画。' : 'Smoother open and close animations for menus. Some menus cannot animate their close due to platform limits.',
            checked: prefs.uiTransition,
            onChange: update('uiTransition'),
          }),
          h(Row, {
            title: zh ? '禁用菜单模糊效果' : 'Disable menu blur',
            desc: zh ? '禁用原版菜单聊胜于无的模糊效果，增加流畅度和整体感。' : 'Drops the stock menu blur for smoother rendering and a more unified look.',
            checked: prefs.disableMenuBlur,
            onChange: update('disableMenuBlur'),
          }),
          h(Row, {
            title: zh ? '增加设置窗口尺寸' : 'Larger settings panel',
            desc: zh ? '增加设置窗口的最大宽度和高度上限，以增加可视范围。' : 'Raises the settings panel maximum width and height caps for more visible content.',
            checked: prefs.settingsWide,
            onChange: update('settingsWide'),
          }),
          h(Row, {
            title: zh ? 'Windows 默认使用微软雅黑字体' : 'Use Microsoft YaHei by default on Windows',
            desc: zh ? '将 Windows 端默认字体改为微软雅黑。微软雅黑带有 hinting，使文字在显示设置低于 200% 缩放比例下，更加锐利清晰。\n若手动设置了字体，或使用 macOS 端，则不受影响。' : 'Use Microsoft YaHei as the default Windows font. It carries hinting, which keeps text sharp below 200% display scaling.\nHas no effect if you set a font manually, or on macOS.',
            checked: prefs.winFont,
            onChange: update('winFont'),
          }),
),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '导航和工作区' : 'Navigation and workspace'),
          h(Row, {
            title: zh ? '隐藏左上角 Logo' : 'Hide the top-left logo',
            desc: zh ? '隐藏侧栏顶部的 Logo。' : 'Hide the logo at the top of the sidebar.',
            checked: prefs.hideLogo,
            onChange: update('hideLogo'),
          }),
          h(Row, {
            title: zh ? '统一新会话按钮样式' : 'Unified new-session button',
            desc: zh ? '将新会话按钮样式改为与导航按钮一致的样式。' : 'Style the new-session button the same as the navigation buttons.',
            checked: prefs.invertNewSession,
            onChange: update('invertNewSession'),
          }),
          h(Row, {
            title: zh ? '导航折叠' : 'Collapsible navigation',
            desc: zh ? '在导航下方显示折叠箭头，可展开和收起。' : 'Show a collapse arrow under the navigation to expand and collapse it.',
            checked: prefs.navCollapse,
            onChange: update('navCollapse'),
          }),
          h(Row, {
            title: zh ? '弱化工作区名称' : 'Dim workspace names',
            desc: zh ? '工作区名称弱化，使工作区和会话更易区分。' : 'Dim workspace names so workspaces and sessions are easier to tell apart.',
            checked: prefs.dimSessions,
            onChange: update('dimSessions'),
          }),
          h(Row, {
            title: zh ? '隐藏会话悬停多余按钮' : 'Hide extra session-row buttons',
            desc: zh ? '隐藏会话悬停时除了菜单和置顶之外的其他按钮，避免拥挤遮盖过多标题。\n正常情况下这些按钮都已经在右键菜单中包含。若其他插件添加的按钮未在右键菜单包含，可以关闭此功能。' : 'Hide every button on a hovered session row except the "…" menu and pin, so they stop crowding the title.\nThese actions are normally in the right-click menu too; turn this off if a plugin adds a button that is not.',
            checked: prefs.hideRowButtons,
            onChange: update('hideRowButtons'),
          }),
          h(Row, {
            title: zh ? '显示删除会话菜单' : 'Show Delete session in the menu',
            desc: zh ? '右键点击侧栏会话，确认后永久删除本地记录。' : 'Right-click a sidebar session to permanently delete its local history after confirmation.',
            checked: prefs.sessionDelete,
            onChange: update('sessionDelete'),
          }),
          h(Row, {
            title: zh ? '会话前圆点' : 'Session leading dot',
            desc: zh ? '在侧栏工作区会话前显示一个圆点标记。' : 'Show a dot marker before each session in the sidebar.',
            checked: prefs.sessionDot,
            onChange: update('sessionDot'),
          }),
),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '会话标题栏' : 'Session header'),
          h(Row, {
            title: zh ? '柔化标题栏与会话区域过渡' : 'Soften the header-to-conversation transition',
            desc: zh ? '移除分割线，使用柔化边缘过渡标题栏和会话正文。' : 'Remove the divider and use a soft edge to ease the transition between the header and the conversation.',
            checked: prefs.headerFade,
            onChange: update('headerFade'),
          }),
          h(Row, {
            title: zh ? '会话标题栏紧凑化' : 'Compact session header',
            desc: zh ? '将视图切换按钮移到右上工具按钮处。使会话内容可视范围更大。\n此按钮在对话模式下默认隐藏，鼠标位于标题栏区域时才会显示。' : 'Move the view switcher button to the toolbar buttons in the top-right, giving the conversation more room.\nIn the conversation view it is hidden by default and only appears when the pointer is over the header.',
            checked: prefs.compactHeader,
            onChange: update('compactHeader'),
          }),
          h(Row, {
            title: zh ? '紧凑标题栏始终显示视图切换控件' : 'Always show view switcher',
            desc: zh ? '在对话视图下不自动隐藏视图切换控件。' : 'Keep the view switcher visible in the conversation view instead of hiding it until hover.',
            checked: prefs.compactAlwaysShow,
            disabled: !prefs.compactHeader,
            onChange: update('compactAlwaysShow'),
          })),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '会话宽度' : 'Conversation width'),
          h(Row, {
            title: zh ? '使用百分比宽度' : 'Use percentage widths',
            desc: zh ? '拖动滑杆自动启用，可选范围为会话可用宽度的 60% 到 100%。关闭后恢复 DSH 页面边距。' : 'Moving a slider enables this mode. Choose 60% to 100% of the available pane width. Turn off to restore DSH margins.',
            checked: prefs.percentWidths,
            onChange: update('percentWidths'),
          }),
          h(Row, {
            title: zh ? '输入框与消息正文等宽' : 'Match composer width to messages',
            desc: zh ? '开启时两条滑杆同步，关闭后可分别调整。' : 'Move both sliders together. Turn off to adjust them independently.',
            checked: prefs.matchComposerWidth,
            onChange: update('matchComposerWidth'),
          }),
          h(WidthRow, {
            title: zh ? '正文宽度' : 'Message width',
            value: prefs.messageWidth, active: prefs.percentWidths, disabled: !prefs.enabled,
            onChange: resize('messageWidth'),
          }),
          h(WidthRow, {
            title: zh ? '输入框宽度' : 'Composer width',
            value: prefs.matchComposerWidth ? prefs.messageWidth : prefs.composerWidth,
            active: prefs.percentWidths, disabled: !prefs.enabled,
            onChange: resize(prefs.matchComposerWidth ? 'messageWidth' : 'composerWidth'),
          })),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '输入区与用量信息' : 'Composer and usage'),
          h(Row, {
            title: zh ? '紧凑显示目标与 WSL 提示' : 'Compact goal and WSL notices',
            desc: zh ? '缩小目标栏间距，空间足够时并排显示运行环境标题与提示。' : 'Tighten goal spacing and show the WSL heading and message side by side when space allows.',
            checked: prefs.compactComposerNotices,
            onChange: update('compactComposerNotices'),
          }),
          h(Row, {
            title: zh ? '优化布局' : 'Optimize layout',
            desc: zh ? '统计栏与输入框对齐，上下文用量靠右，空间不足时自动换行。' : 'Align stats with the composer, keep context usage on the right and wrap on narrow screens.',
            checked: prefs.optimizeStatsLayout,
            onChange: update('optimizeStatsLayout'),
          }),
          h(Row, {
            title: zh ? '显示余额' : 'Show balance',
            desc: zh ? '在输入框下方性能与用量中显示余额。' : 'Show the account balance in the performance and usage row.',
            checked: prefs.showBalance,
            onChange: update('showBalance'),
          }),
          h('div', { className: 'dcc-row' },
            h('div', { className: 'dcc-row-text' },
              h('div', { className: 'dcc-row-title' }, zh ? '余额警告阈值' : 'Low balance threshold'),
              h('div', { className: 'dcc-row-desc' }, zh ? '余额低于此值将变为红色。最小为 0。' : 'The balance turns red below this value. Minimum 0.')),
            h('input', {
              type: 'number',
              min: '0',
              step: '1',
              className: 'dcc-number',
              value: prefs.balanceThreshold,
              'aria-label': zh ? '余额警告阈值' : 'Low balance threshold',
              onChange: (event) => {
                /* min 属性只是浏览器提示，拦不住手输负数或非法值，这里兜底归 0 */
                const next = Number(event.target.value);
                update('balanceThreshold')(Number.isFinite(next) && next >= 0 ? next : 0);
              },
            })),
          h('div', { className: 'dcc-row' },
            h('div', { className: 'dcc-row-text' },
              h('div', { className: 'dcc-row-title' }, zh ? '余额小数位数' : 'Balance decimal places'),
              h('div', { className: 'dcc-row-desc' }, zh ? '余额显示的小数位数。' : 'How many decimal places the balance shows.')),
            h('select', {
              className: 'dcc-select',
              value: String(prefs.balanceDecimals),
              'aria-label': zh ? '余额小数位数' : 'Balance decimal places',
              onChange: (event) => update('balanceDecimals')(Number(event.target.value)),
            }, [2, 3, 4, 5, 6].map((n) => h('option', { key: n, value: String(n) }, zh ? `${n} 位` : String(n)))))),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '插件管理' : 'Plugin management'),
          h(Row, {
            title: zh ? '显示一键更新按钮' : 'Show Update all button',
            desc: zh ? '检查单独安装的插件，包括已停用的插件。内置插件随 DSH 升级，不列入检查。' : 'Check separately installed plugins, including disabled ones. Bundled plugins are updated with DSH.',
            checked: prefs.pluginUpdates,
            onChange: update('pluginUpdates'),
          })),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '实验性功能' : 'Experimental'),
          h(Row, {
            title: zh ? 'Execution Host 环境检查' : 'Execution Host environment check',
            desc: zh ? '检查官方 Execution Host 是否开启；未开启时显示安装按钮。按钮还会检查并自动安装可用的 dsh-plugin-wsl-env。' : 'Check whether the official Execution Host is enabled. When it is off, show an install button that also checks and installs dsh-plugin-wsl-env when available.',
            checked: prefs.experimentalExecHost,
            onChange: update('experimentalExecHost'),
          }),
          h(ExperimentalEnvPanel, { prefs, zh })),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '规范化' : 'Normalization'),
          h(Row, {
            title: zh ? '指针样式规范化' : 'Normalize pointer styles',
            desc: zh ? '遵循桌面软件的指针样式规范，仅链接等跳转性元素会更改指针样式为「手形」。' : 'Follows desktop conventions: only links and other navigational elements show a hand cursor.',
            checked: prefs.pointerNormalize,
            onChange: update('pointerNormalize'),
          }),
          h(Row, {
            title: zh ? '文本可选中限制' : 'Restrict text selection',
            desc: zh ? '遵循桌面软件的规范，使 UI 界面元素的文本不可被选中。' : 'Follows desktop conventions: text in interface elements cannot be selected.',
            checked: prefs.textSelectLimit,
            onChange: update('textSelectLimit'),
          })),
        h('div', { className: 'dcc-group' },
          h('div', { className: 'dcc-group-title' }, zh ? '基础改进' : 'Base fixes'),
          h(InfoRow, {
            title: zh ? '基础细节改进和修复' : 'Base detail fixes and improvements',
            desc: zh
              ? [
                '这些基础修复和改进影响很小，会始终启用，除非关闭总开关。',
                '- 左侧导航栏部分布局细节优化。',
                '- 工作区文件夹悬停时保留图标。',
                '- 已归档会话显示删除线。',
                '- 选择题弹窗细节优化。',
                '- 优化加载界面，正文切换时渐显。',
                '- 修复二级右键菜单消失延迟。',
                '- 顶栏更多菜单添加"重载前端界面"按钮，卡顿时可重载界面，不会中断任务。',
              ].join('\n')
              : [
                'These small fixes and improvements are always on unless the master switch is off.',
                '- Layout details refined in the left navigation.',
                '- Workspace folder icons stay visible on hover.',
                '- Archived sessions show a strikethrough.',
                '- Multiple-choice dialog details refined.',
                '- Refined the loading screen and added a fade-in when the conversation content changes.',
                '- Fixed the delay when closing a second-level context menu.',
                '- Added a "Reload frontend" button to the top-bar overflow menu; reloads the UI when it lags, without interrupting tasks.',
              ].join('\n'),
          })),
        h('div', { className: 'dcc-meta-row' },
          h('p', { className: 'dcc-meta' },
            /* 中文之间用一个全角空格（\u3000）分隔，比两个半角空格更稳 */
            zh
              ? `版本 ${VERSION}\u3000更新日期 ${UPDATED}\n支持 DSH v0.3.0-rc.2 及以上版本`
              : `Version ${VERSION}  Updated ${UPDATED}\nRequires DSH v0.3.0-rc.2 or later`),
          h('button', {
            type: 'button',
            className: 'dcc-reset',
            onClick: () => setConfirmReset(true),
          }, zh ? '重置设置' : 'Reset')),
        confirmReset ? h('div', { className: 'dcc-modal', role: 'presentation' },
          h('div', {
            className: 'dcc-modal-mask',
            'aria-hidden': 'true',
            onClick: () => setConfirmReset(false),
          }),
          h('div', { className: 'dcc-modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': zh ? `重置${settingsLabel()}设置` : `Reset ${settingsLabel()} settings` },
            h('div', { className: 'dcc-modal-content' },
              h('div', { className: 'dcc-modal-title' }, zh ? `重置${settingsLabel()}设置` : `Reset ${settingsLabel()} settings`),
              h('div', { className: 'dcc-modal-body' }, zh ? '将会重置本插件的所有设置项到默认状态。' : 'Every option in this plugin will be reset to its default.')),
            h('div', { className: 'dcc-modal-actions' },
              h('button', { type: 'button', className: 'dcc-modal-btn', onClick: () => setConfirmReset(false) }, zh ? '取消' : 'Cancel'),
              h('button', { type: 'button', className: 'dcc-modal-btn dcc-modal-primary', onClick: () => { resetPrefs(); } }, zh ? '重置' : 'Reset'))))
          : null);
    }

    function SectionIcon(props) {
      const size = props !== null && typeof props === 'object' && typeof props.size === 'number' ? props.size : 16;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 64 64', fill: 'none', 'aria-hidden': true,
      },
      h('rect', { x: 6, y: 6, width: 52, height: 52, rx: 15, stroke: 'currentColor', strokeWidth: 4, strokeDasharray: '8 6' }),
      h('rect', { x: 16, y: 16, width: 32, height: 32, rx: 5, fill: 'currentColor' }));
    }

    return {
      name: NAME,
      inject: ['slots'],
      apply(ctx) {
        ctx.effect(() => {
          const initial = readPrefs();
          applyPrefs(initial);
          if (windowsDesktop() && initial.windowMemory) void windowCommand(initial.enabled ? 'sync' : 'stop', initial);
          let removeCss;
          if (typeof styles !== 'undefined' && styles !== null && typeof styles.insert === 'function') {
            removeCss = styles.insert(css);
          } else {
            const tag = document.createElement('style');
            tag.setAttribute('data-dsh-ui-plus', '');
            tag.textContent = css;
            document.head.appendChild(tag);
            removeCss = () => tag.remove();
          }
          const removeNewSessionRow = installNewSessionRow();
          const removeRowActionFilter = installRowActionFilter();
          const removeViewSwitcher = installViewSwitcher();
          const removeBootCover = installBootCover(readPrefs());
          const removePluginPin = installNavToggle();
          const removeMenuOrigin = installMenuOrigin();
          const removeReloadItem = installReloadMenuItem();
          const removeHistoryHint = installHistoryHint();
          const removeBootHint = installBootHint();
          const removeFirstRun = installFirstRunNotice();
          const removeDialogExit = installDialogExit();
          return () => {
            removeCss();
            removeNewSessionRow();
            removeRowActionFilter();
            removeViewSwitcher();
            removeBootCover();
            removePluginPin();
            removeMenuOrigin();
            removeReloadItem();
            removeHistoryHint();
            removeBootHint();
            removeFirstRun();
            removeDialogExit();
            clearPrefsAttributes();
          };
        }, `${NAME}: styles and preference attributes`);

        ctx.inject(['slots', 'sessions'], installSessionDelete);
        /* 仅余额依赖账户服务。兼容 0.3 的点号写法，0.4 会规范化为 remote:account。 */
        ctx.inject(['slots', 'remote', 'remote.account'], installBalancePill);
        let market;
        ctx.inject(['remote', 'remote:pluginMarket'], (scope) => {
          scope.effect(() => {
            market = scope.remote.pluginMarket;
            return () => { market = undefined; };
          }, `${NAME}: optional plugin indexes`);
        });
        ctx.inject(['remote', 'remote:pluginManager'], scope => installUpdateButton(scope, () => market));

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'ui-plus',
          order: 90,
          label: settingsLabel,
        }, Section));

        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: 'ui-plus',
          order: 90,
          label: settingsLabel,
        }, SectionIcon));
      },
    };
  },
});
