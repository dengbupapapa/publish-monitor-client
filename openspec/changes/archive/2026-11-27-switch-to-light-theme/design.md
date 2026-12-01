# Design

## Context

项目当前的暗色主题由两层共同支撑：
1. **Ant Design Vue 主题算法**（`App.vue` 中的 `theme.darkAlgorithm`）——控制所有 antd 组件的背景、边框、表格行色、模态框等
2. **自定义 CSS 变量**（`src/styles/app.css` `:root` 下的 `--pm-*` 系列）——供自绘区域（对照 diff、记录侧栏、导航）复用

另外第三层是散落在各文件中的硬编码语义色（差异标签色、链接色、降级提示、半透明高亮层），不透明，不受变量控制。

## Goals / Non-Goals

**Goals:**
- 全站切换为白色亮色基调，视觉风格与 Ant Design Vue 亮色预设协调
- 保持差异区域（diff）的语义可读性——绿增红删黄替的三色语义不变
- 选中/高亮状态在白色背景上清晰可辨

**Non-Goals:**
- 不引入主题切换功能（如跟随系统的明暗模式切换）
- 不改变任何功能布局、组件结构或交互逻辑
- 不重新设计差异标记的语义（绿增、红删、黄替保持不变）

## Decisions

### D1: Ant Design Vue 算法切换

**决策**: `theme.darkAlgorithm` → `theme.defaultAlgorithm`（或直接省略 `algorithm` 字段）

**理由**: Ant Design Vue 默认即为亮色预设 `defaultAlgorithm`。切换后所有 antd 组件（表格、按钮、模态框、标签、输入框、Alert、Result、Pagination 等）自动转亮，无需逐个覆盖 token。主色 `colorPrimary: '#4c8ef7'` 保持不变。

**替代方案**: 保留 darkAlgorithm 但覆盖所有 token。否决——工作量大，且 antd 暗色预设的许多 token（如 `colorBgContainer: '#1f1f1f'`）是自绘变量的来源，两者不同步会导致组件与自绘区域出现两套配色。

### D2: CSS 变量值反转

**决策**: 在 `src/styles/app.css` 中整体替换 `:root` 变量值：

| 变量 | 暗色值 | 亮色值 | 来源 |
|------|--------|--------|------|
| `--pm-bg` | `#141414` | `#ffffff` | 白色背景 |
| `--pm-panel` | `#1f1f1f` | `#fafafa` | 面板/表头/侧栏背景 |
| `--pm-panel-2` | `#262626` | `#f0f0f0` | 卡片/行内代码背景 |
| `--pm-line` | `#303030` | `#e8e8e8` | 分割线/边框 |
| `--pm-text` | `rgba(255,255,255,.85)` | `rgba(0,0,0,.85)` | 主文字色 |
| `--pm-muted` | `rgba(255,255,255,.45)` | `rgba(0,0,0,.45)` | 次要文字色 |
| `--pm-accent` | `#4c8ef7` | `#4c8ef7` | 保持不变（蓝色主色在亮色上同样有效） |

**理由**: `--pm-*` 变量被 `diff.css`、`App.vue`、`MatchResultDetail.vue`、`MatchResultList.vue`、`ScheduledTaskList.vue` 等广泛引用，一处替换全局生效。取值参考 Ant Design Vue 亮色预设的对应 token（`colorBgContainer: '#fafafa'`、`colorBorder: '#e8e8e8'`）以确保协调。

### D3: 硬编码语义色调整

**决策**: 将差异区域硬编码的亮色差异色（`#6fdc8c` 亮绿、`#ff8b8b` 亮红、`#ffd28a` 亮黄）替换为 antd 标准语义色（`#52c41a`、`#ff4d4f`、`#faad14`）。

**理由**: 原先是为暗色背景设计的高饱和亮色（darkAlgorithm 预设的 semantic 变体），在白色背景上对比度不足（WCAG AA 要求 4.5:1）。antd 亮色预设的标准色在白底上对比度达标，且与 antd Tag/Alert 的语义色一致。

**替代方案**: 保留现有差异色。否决——实际视觉效果会变成白底上的淡色点缀，可读性差。

### D4: 半透明背景叠色

**决策**: 调整依赖暗色底色的半透明层：

- `.row.selected` (`rgba(76,142,247,0.07)`) → `rgba(76,142,247,0.08)` 或 `#e6f0ff`（实心淡蓝）
- `mark.hl.is-active` (`rgba(76,142,247,0.32)`) → `rgba(76,142,247,0.25)`
- `.empty-side` 斜纹 (`rgba(139,149,168,0.07)`) → `rgba(0,0,0,0.04)` 或 `#f9f9f9` 整行淡灰
- `.rendered a` 链接色 (`#7fb0ff`) → `#1677ff`（antd 亮色标准链接蓝）
- `.degraded` 降级提示色 (`#ffd9a8`) → `#d48806` + 背景 `rgba(250,173,20,0.1)`

**理由**: 半透明 rgba 叠在白色上会几乎消失（0.07 × 255 ≈ 18，叠加白底后感知差异仅 ~7%），需要提高不透明度或改用实心淡色。

## Risks / Trade-offs

- **[遗漏硬编码色值]** → 执行时用 `grep -r "color:" src/` 和 `grep -r "background:" src/` 扫一遍 scoped style，确保没有其他暗色专属色值
- **[对照区视觉平衡]** → diff 区域结构复杂（双栏 + SVG 连线 + 中缝 + 记录侧栏），切换后需要实际跑起来检查各层 z-index 和颜色对比是否仍然和谐
- **[无自动化视觉回归测试]** → 项目目前没有 screenshot 测试，依赖人工检查。改动集中在 4 个文件，风险可控
