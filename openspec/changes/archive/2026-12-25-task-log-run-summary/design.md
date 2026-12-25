# Design

## Context

- 列表页 `src/views/TaskLogList.vue` 使用 Element Plus `el-table`，列定义在 `columns` 数组，单元格按 `column.key` 分支渲染；数据来自 `GET /diff-runs`，行内 `analysis_issues` / `persist_rejections` 为数据库原始 JSON（可为 `null`），`error` 为字符串。
- 详情页 `src/views/TaskLogDetail.vue` 使用 `el-descriptions` + 多个 `<section class="block">` 顺序平铺；当前依赖 `describeCronSafely` 展示 cron 中文描述，并展示 `counts`、`rejected`、`analysis_issues`、`note`、`error` 等区块。
- 最新后端 `GET /diff-runs/{id}` 返回归一化后的 `analysis_issues`（`warnings`/`errors` 数组）、`rejected`（`total` + `items[{input_article_id, reason}]`）、`diagnostics`（字符串数组）与完整的 `params_snapshot`；列表行仍返回原始 JSON 列。
- 纯函数与单测约定集中在 `src/api/taskLogs.js` 与 `src/api/taskLogs.test.js`（Node 原生 `node --test`，无组件测试框架）；视图层逻辑尽量保持薄。

## Goals / Non-Goals

**Goals:**
- 列表新增「运行概要」列并保持原有分页、过滤、排序行为不变。
- 详情按固定顺序按需渲染异常/诊断区块，并统一「一级业务」命名。
- 把概要提取、快照非空判定等可测逻辑下沉为纯函数并补单测。

**Non-Goals:**
- 不改后端接口、请求参数与数据库字段；不兼容旧版后端字段（缺 `diagnostics` / `rejected` 时按空处理即可）。
- 不改动列表的过滤参数语义、选项接口与地址状态机。
- 不改其它页面（匹配结论列表/详情、定时任务列表）的「账号」命名。

## Decisions

1. **在 `src/api/taskLogs.js` 增加纯函数 `runSummaryItems(record)` 与 `hasSnapshotData(snapshot)`。**
   - `runSummaryItems(record)` 按固定顺序返回 `[{ key, label, count? }]`：仅收录有数据的项——`analysis_issues.errors` 为非空数组 → `分析错误（n）`；`analysis_issues.warnings` 非空 → `分析警告（n）`；`persist_rejections.total` 为有限正数 → `存储失败（n）`；`error` trim 后非空 → `运行失败`（无 `count`）。输入为 `null` 或非对象时按空处理，不抛错。
   - `hasSnapshotData(snapshot)` 判定对象任意键有值：非 `null`/`undefined`、字符串 trim 后非空、数组长度 > 0、普通对象键数 > 0（递归判定，避免 `{ params: {}, cron: null }` 被当成有数据）。
   - 理由：这两处判定在列表与详情都要用、边界多（null、缺字段、空对象），放视图里难测。备选是各自在视图内写内联函数，会重复且无法用现有测试栈覆盖，不采用。

2. **列表「运行概要」作为独立列插入 `columns` 中 `status` 之后。**
   - 列宽约 `160`；单元格按 `runSummaryItems(record)` 结果逐行渲染（每条一行，`分析错误` 用错误红色、`分析警告` 用警示色、`存储失败` 用警示色、`运行失败` 用错误红色或 `el-tag` 轻量文本），列表为空时渲染「—」占位。
   - 只读展示，不引入悬停详情或弹层；`运行失败` 悬停可显示 `error` 文本（可选 `title`），不展开长文。
   - 理由：`el-table` 多行文本会撑高行高，但概要项最多 4 行、信息价值高；若用逗号拼接成一行在窄列会被截断。备选是超宽列或 tooltip 汇总——可读性不如直接逐行展示。

3. **详情区块用 `v-if` 按需渲染，顺序由模板顺序固定为：基本信息 → 参数快照 → 运行失败 → 分析错误 → 分析警告 → 存储失败 → 匹配结论编号 → 诊断数据。**
   - 各区块条件：`hasSnapshotData(payload.params_snapshot)`；`hasText(payload.error)`；`errors.length > 0`；`warnings.length > 0`；`rejectedTotal > 0 || rejectedItems.length > 0`；`matchResultIds.length > 0`；`diagnostics.length > 0`。无数据时不渲染 `<section>`，不再输出「无」或空态提示。
   - 基本信息区块不设条件，始终渲染；基本信息的字段集合与现有 `el-descriptions` 一致，仅把「账号 / 账号编号」标签改为「一级业务 / 一级业务编号」。
   - 理由：模板顺序即视觉顺序，不引入显式排序数组，改动直观。

4. **参数快照改展示完整 JSON，移除 `describeCronSafely` 依赖及旧三项拆解渲染。**
   - 用 `JSON.stringify(payload.params_snapshot, null, 2)` 放在 `<pre class="code-block">` 中（复用现有样式，保留滚动与换行）；不再展示任务名称、cron 中文描述、流程参数三行描述。
   - 同时删除详情页对 `@/components/cron/cronText` 的导入，以及 `cronCell` / `cronRaw` / `count-grid` / `count-card` / `rejected-summary` 等不再使用的样式，避免死代码。
   - 理由：需求明确改为完整 JSON，保留调试字段（`origin`、`thread_id` 等）可见。

5. **详情存储失败读取 `rejected`（而不是 `persist_rejections`），诊断读取 `diagnostics`。**
   - `rejected` 缺席时容错为空对象；`items` 非数组时按空数组；标题计数取 `Number(rejected.total) || 0`，明细逐项显示 `input_article_id` 与 `reason`（复用旧被拒篇目表格的列与样式语义，标题改为「存储失败（n）」）。
   - `diagnostics` 非数组时按空数组，非空时用列表逐条渲染，样式可复用现有 `.issue-list`。
   - 理由：后端详情接口已做字段映射，前端不得回读原始键 `subject`。

6. **列表「账号」改称「一级业务」覆盖三处：列标题、筛选标签与 `aria-label`、过滤无命中空态文案。**
   - 仅改展示文案与 `aria-label`，请求参数仍为 `biz_scope`，选项接口与地址 query 键不变；测试与 spec 中涉及展示文案的断言一并更新。
   - 理由：需求要求列表与详情统一命名，避免同一维度两种叫法。

## Risks / Trade-offs

- [列表行高被「运行概要」撑高，影响一屏条数] → 概要项最多 4 行且只展示非空项；给列设固定宽度并允许单元格内紧凑行距；如后续反馈过高，可改为「标签 + 数值」紧凑一行，不改数据口径。
- [后端版本滞后时字段缺失导致误判为「无异常」] → `runSummaryItems` 与详情派生对缺失/`null`/非对象全部容错为空，不抛错；验收时确认后端为最新版本（含 `diagnostics` 与 `rejected` 映射）。
- [本地调试直写运行的 `params_snapshot` 只含 `origin`/`thread_id` 等键也会展示快照区块] → 这是按「任一键有值即展示」口径的预期行为，完整 JSON 能解释该次运行来源；不额外过滤调试键。
- [诊断或分析文本过长撑破布局] → 复用现有 `white-space: pre-wrap; word-break: break-word` 与代码块最大高度滚动；列表概要只展示标题计数，不展开长文。
- [删除 `note` 等字段展示后，关注告警文本的旧路径失效] → 告警由「分析警告（n）」逐条展示，信息无丢失；spec 中已同步移除相关要求。

## Migration Plan

- 纯前端展示层变更，无数据迁移、无接口变更；与最新版后端一起发布即可。
- 回滚即还原 `TaskLogList.vue`、`TaskLogDetail.vue`、`taskLogs.js` 及测试文件；不涉及持久化状态。
