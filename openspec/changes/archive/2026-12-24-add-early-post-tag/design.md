# Design

## Context

动机见 `proposal.md`。当前状态与约束：

- 后端列表接口每行已返回两侧时间：`input.source_post_time`（发布稿件发布时间，非空 datetime）与 `reference.source_complete_time`（内部稿件审核完成时间，非空）；不匹配行的 `reference` 为 `null`。
- 列表页通过 `formatTime()` 统一格式化时间，输出形如 `2026/11/23 10:00:00`；「发布时间」列宽 `170px`，表格 `scroll.x` 为 `1360`，该列在时间文本填满后已无横向余量。
- 项目使用 ant-design-vue 4.2.6，组件按需自动引入，`a-tag` 已用于状态列与结果列。
- 列表辅助函数（`changeSummary` 等）集中在 `src/diff/records.js`，由 `node --test` 直接覆盖。

## Goals / Non-Goals

**Goals:**

- 以纯函数判定「发布早于审核完成」，可单测、无框架依赖。
- 在保持「发布时间」列宽与表格横向滚动宽度不变的前提下展示 tag。
- 本地预览 stub 能覆盖命中与未命中两类行，便于浏览器验收。

**Non-Goals:**

- 不修改后端接口、数据库字段或任何请求参数。
- 不改变结果列、匹配态、过滤、排序、分页与错误处理。
- 不在「审核完成时间」列、详情页或定时任务页重复该标记；不调整时间展示格式。

## Decisions

### D1: 时间在上、tag 换行在下，保持列宽 170 不变（方案 A）

「发布时间」单元格改为纵向排布（`display: flex; flex-direction: column; align-items: flex-start; gap: 4px`），第一行仍是现有 `.time` 文本并加 `white-space: nowrap`，命中时第二行渲染 `a-tag`。

- 否决「同行追加并加宽列到约 290」：会让 `scroll.x` 从 `1360` 增至约 `1490`，挤压其它列的可见宽度。
- 否决「tag 文字缩略」：文案由规格固定为「早于审核完成时间」，不另造说法。
- 未命中行只有一个 `.time` 子节点，版式与现在一致；命中行行高增加约一个 tag 高度，可接受。

### D2: 判定为 `src/diff/records.js` 中的纯函数 `isPostBeforeReview(record)`

实现要点：

- 取 `record?.input?.source_post_time` 与 `record?.reference?.source_complete_time`，用 `new Date(value)` 解析；值为空、`new Date()` 得到 `NaN` 时视为缺失。
- 两侧都有效且 `publishMs < reviewMs` 时返回 `true`；相等、晚于、任一侧缺失或非法均返回 `false`。
- 解析方式与 `formatTime()` 一致（后端返回不带时区的本地时间串），因此「显示的时间」与「比较的时间」不会出现口径分叉。
- 放在 `records.js` 而非组件内：与 `changeSummary` 同处，`node --test` 可脱离 Vue 直接测；组件里按 `changeSummary` 的既有做法导入并在模板中调用（类似本地 `isEnterable(record)`）。

### D3: 淡黄色使用 `<a-tag color="gold">` 预设

ant-design-vue 的 `gold` 预设为浅黄底 + 金黄边框，符合「淡黄色」要求，且与状态列、结果列使用 `a-tag` 预设色的方式一致。不新增自定义主题色或 CSS 变量。

替代方案 `color="yellow"`（饱和度高）与自定义 class（多一套颜色维护）均被否决。

### D4: 标记与结论判定、取数完全解耦

函数只读两侧时间，不看 `matched`、`status`、`records`；`reference` 为 `null` 时自然无 tag。该标记不进入 `changeSummary`、不参与空态判断、不触发额外请求。

## Risks / Trade-offs

- [命中行行高变化可能导致同页行高不齐] → 属于上下排方案的固有代价，用户已选定；用本地 stub 在浏览器确认表格观感与对齐无明显跳动。
- [tag 在 170px 列内换行或被表格单元格溢出裁切] → tag 固有宽度约 110px 小于列宽，时间行加 `nowrap`；`a-tag` 的默认外边距如影响贴边，可在局部样式中清零右侧外边距。
- [预览 stub 样本行缺少时间字段，无法目视验收] → 在 `scripts/preview-stub.mjs` 的样本行补上 `source_post_time` 与 `source_complete_time`，让循环行同时覆盖早于、晚于/相等与 `reference` 缺失情形；仅影响本地 stub，不影响生产。
- [两侧时间相等时误标] → 判定用严格小于，单测覆盖相等边界。

## Migration Plan

无数据与接口迁移。上线即生效；回滚只需还原前端文件（`MatchResultList.vue`、`records.js`、对应单测、stub 与文档）。
