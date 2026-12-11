# Design

## Context

`@vue-js-cron/light` 在 `light.css` 里内置了三套配色开关，靠祖先类名命中：

```
.ant                   → --cl-bg-color: none；.cl-menu { --cl-bg-color: #fff }      浅色菜单
.dark .ant             → 文字 inherit、边框 #fff9、选中 #111b26 / #3497f3
.dark .ant .cl-menu    → --cl-bg-color: #1f1f1f；--cl-hover-bg-color: #ffffff14    深色菜单
```

`CronInput.vue` 当前在 `CronLight theme="ant"` 外面套了 `class="cron-picker-theme dark"`，于是命中 `.dark .ant .cl-menu`，把下拉菜单背景写死为 `#1f1f1f`。这条选择器是三个类（优先级 0,3,0），而组件 scoped 的 `.cron-picker[data-v-*]` 只有 0,2,0，且变量声明在根元素上、只能靠继承下传——继承值永远输给直接声明，所以本地 `--cl-*` 覆盖不到 `.cl-menu`。

这处 `dark` 是暗色主题时期有意加的（原注释记录：`.ant` 主题菜单强制白底，在暗色页面上刺眼）。应用已在 `switch-to-light-theme` 中切换为白色基调，该补丁因此变成缺陷。

## Goals / Non-Goals

**Goals:**
- 让任务规则下拉面板回落到库内置的 `.ant` 亮色主题：白底、antd 风格阴影与圆角
- 保留现有 `--cl-*` 变量覆盖（文字、边框、悬停、选中态继续对齐项目变量）

**Non-Goals:**
- 不改变点选器的结构与交互（点选生成表达式、校验、预览逻辑不动）
- 不改动 `@vue-js-cron/light` 的依赖版本或对其 CSS 做覆盖式补丁
- 不引入主题切换能力

## Decisions

### D1: 移除 `dark` 类，而不是写 CSS 覆盖 `.cl-menu`

**决策**：删除外层容器的 `dark` 类，仅保留 `cron-picker-theme`。

**理由**：`dark` 的唯一作用就是命中库的深色菜单规则，删除后自然落回 `.ant` 的 `--cl-bg-color: #fff`、`0 6px 16px` 阴影与 8px 圆角，与 antd 下拉观感一致，零新增 CSS。

**替代方案**：在 scoped 样式中写 `:deep(.cl-menu) { --cl-bg-color: #fff }` 覆盖。否决——需要 `:deep` 穿透，且与库内置的 `.dark .ant .cl-menu`（0,3,0）比优先级容易反复；删除类名才是消除冲突源。

### D2: 注释改为「反向警示」

**决策**：把原注释改写成「亮色祖先命中 `.ant`；不要再加 `dark`，否则菜单变黑」。

**理由**：原注释明确指导后来者加 `dark`，若不改写，下次有人遇到白底问题会照做并把 bug 加回来。注释需解释清楚两个主题开关的取舍。

### D3: `--cl-*` 变量覆盖保持不变

**决策**：`--cl-text-color: var(--pm-text)`、`--cl-bg-color: var(--pm-panel-2)`、`--cl-border`、`--cl-hover-*`、`--cl-selected-*` 全部保留。

**理由**：这些变量在亮色主题下取值已正确（`--pm-text` 深色、`--pm-panel-2` 浅灰、`--pm-accent` 蓝色），实测按钮背景 `#f0f0f0`、选中蓝框、提示文字 `rgba(0,0,0,0.45)` 均可读。改它们只会引入新变量。

## Risks / Trade-offs

- **[项目内其它位置误用 `dark`]** → 已用 `grep` 确认 `src/` 下只剩本次注释中的说明文字，无其它类名残留
- **[移除后菜单在深色屏幕上显得过亮]** → 应用已全站亮色，不适用；若将来恢复暗色主题，应由主题切换机制同时管理该类名，而非硬编码
- **[按钮文字与菜单选中色不完全等同 antd Select]** → 当前为蓝底白字的项目风格（`--pm-accent`），与全站选中态一致，属有意取舍，不在本次范围

## Open Questions

无。
