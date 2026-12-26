// limbussimPro ESLint 配置 (flat config)
// 目标: 抓「笔误级」bug —— 未定义变量(如 params 裸引用)、重复键、不可达代码、
//       注释吞代码等。不做风格强制(引号/缩进不管, 项目已有自己的样式)。
// 运行: node tools/run-eslint.mjs 或直接 npx eslint js/ .dsh-battle-test/
// ⚠ @eslint/js 优先从本机 node_modules 解析；没有就退回 WorkBuddy 隔离工作区
//   （2026-12-04: WorkBuddy 工作区被清空 → 改为本地安装兜底，两边都能跑）
const js = require('@eslint/js');

module.exports = [
  { ignores: ['其它/**', 'assets/**', 'image/**', 'icon/**', 'limbussim/**', '**/*.bak', '**/*.bak-*'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'script',
      globals: {
        // 浏览器全局
        window: 'readonly', document: 'readonly', localStorage: 'readonly',
        console: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly',
        setInterval: 'readonly', clearInterval: 'readonly', requestAnimationFrame: 'readonly',
        URL: 'readonly', Blob: 'readonly', Audio: 'readonly', Image: 'readonly',
        navigator: 'readonly', alert: 'readonly', fetch: 'readonly', performance: 'readonly',
        // 项目跨文件全局: constants.js 的 const 常量在其它 <script> 里直接用
        //   (多 script 标签共享全局作用域, ESLint 单文件分析看不见 → 显式登记)
        TRIGGERS: 'readonly', EFFECTS: 'readonly', SP_KIND_OPTIONS: 'readonly', SP_OP_OPTIONS: 'readonly',
        SIN_TYPES: 'readonly', DMG_TYPE_OPTIONS: 'readonly', CONDITION_OPS: 'readonly',
        AMMO_TYPE_OPTIONS: 'readonly', STATUS_TYPES: 'readonly',
        PANIC_TYPES: 'readonly', PANIC_FX: 'readonly', PANIC_LEVELS: 'readonly',
        DEFAULT_PANIC_TYPE: 'readonly', SKILL_TYPES: 'readonly', DAMAGE_TYPES: 'readonly',
        UNIT_FLAG_LABELS: 'readonly',
        TREMOR_VARIANTS: 'readonly', VALUE_MODES: 'readonly', STATUS_TEMPLATES: 'readonly',
        STAT_OPTIONS: 'readonly', UNIT_FLAG_OPTIONS: 'readonly', MULTIPLY_SOURCE_OPTIONS: 'readonly',
        getTremorVariantOptions: 'readonly',
        editingStatusIndex: 'writable',
        // ★ P8: panic-blocks.js 需要读 editor_system.js 的当前编辑下标（跨 <script> 共享全局词法作用域）
        editingPanicIndex: 'writable',
        // editor_lct_sections.js 读 editor_system.js 顶层 let（同一全局词法作用域）
        editingUnitIndex: 'writable',
        // 编辑器/战斗页跨文件函数 (editor_system ↔ skill-blocks ↔ battle_system ↔ HTML onclick)
        editSkillDetail: 'writable', editPassiveDetail: 'writable', startEditUnit: 'writable',
        renderUnitList: 'writable', renderTeamPanels: 'writable', renderTeamSide: 'writable',
        // ★ 2026-10-25（任务 #9）: LCT 式单页新增的两个跨函数引用（都挂在 window 上）
        renderEditorEmpty: 'writable', refreshUnitListSelection: 'writable',
        renderStatusEvents: 'writable', renderStatusList: 'writable', startEditStatus: 'writable',
        closeStatusEditor: 'writable', closeSinCost: 'writable', updateSinResourceDisplay: 'writable',
        getUnitTarget: 'writable', getTeamSkill: 'writable',
        // 浏览器补充
        location: 'readonly', confirm: 'readonly', FileReader: 'readonly',
        MutationObserver: 'readonly', ResizeObserver: 'readonly',
        // 项目跨文件全局 (battle_system.js 的函数被同文件/HTML 调用)
        allyTeam: 'writable', enemyTeam: 'writable', battleGlobals: 'writable',
        log: 'writable', sleep: 'writable', handleKill: 'writable',
      },
    },
    rules: {
      // —— 笔误级: 保持 error (这是本次引入的核心价值)
      'no-undef': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-redeclare': 'error',
      'no-self-assign': 'error',
      'no-useless-escape': 'error',
      'no-fallthrough': 'off',          // 项目里 switch 有意贯穿较多, 风格问题
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-use-before-define': 'off',    // 函数提升是项目常态
      // —— 卫生级: warn (不挡门禁, 但要在报告里可见)
      'no-unused-vars': ['warn', { args: 'none', varsIgnorePattern: '^_' }],
      'no-empty': 'warn',
      'no-case-declarations': 'warn',   // case 内 const 大量存在, 历史风格
      'no-irregular-whitespace': 'warn',// 中文注释里的全角空格
      'no-useless-assignment': 'warn',
      'no-eq-null': 'off',
      'eqeqeq': 'off',                  // 历史代码 == 太多, 不做强制
    },
  },
  {
    // 定义文件: 全局函数/常量在本文件声明, 与上面 globals 登记重名 → 关 redeclare
    files: ['js/constants.js', 'js/battle_system.js', 'js/core_logic.js', 'js/editor_system.js'],
    rules: { 'no-redeclare': 'off' },
  },
  {
    files: ['.dsh-battle-test/**/*.mjs', 'tools/**/*.mjs'],
    languageOptions: {
      sourceType: 'module',
      globals: { process: 'readonly', globalThis: 'writable' },
    },
  },
];
