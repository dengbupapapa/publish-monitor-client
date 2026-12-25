# Design

## Context

- 服务端（publish-compliance-monitor）已具备本需求全部接口，无需改动：
  - `GET /diff-runs`：`pageNum`（0 起）、`pageSize`（默认 20，上限 200）与五个过滤参数 `status` / `job_type` / `biz_scope` / `biz_type` / `biz_name`，空白视为未传，三级业务名称忽略大小写等值；按 `created_at desc, id desc` 排序；响应 `data = {total, rows}`，条目 18 列不含派生字段。
  - `GET /diff-runs/{run_id}`：在列表条目字段之上再加 `request_key`、`params_snapshot`、`counts`（8 项）、`match_result_ids`、`rejected{total, items≤50}`、`analysis_issues{warnings, errors}`、`note`。
  - `GET /diff-run-options/{job-types,biz-scopes,biz-types,biz-names}`：选项取自运行记录（含历史类型），均支持可选 `job_type` 收窄；`value` 为业务编号、`label` 为名称。
- 客户端为 Vue 3 + Element Plus + vue-router，无全局 store。现有列表页 `MatchResultList.vue` 是「地址即状态」范式（query 驱动 + 规范化 replace 守卫 + AbortController 防竞态 + 筛选左侧带灰色小字标题 + 操作列固定在右）；`ScheduledTaskList.vue` 是同风格的较简单列表页（页头左筛选、右按钮组）。
- 详情页 `MatchResultDetail.vue` 的模式：顶部返回链接把 `route.query` 原样带回列表；`NotFoundError` 与其它失败分开呈现；`el-result` 承载空/错状态。
- API 模块分工：`src/api/http.js`（axios 单例 + 信封剥壳 + `ApiError`/`NotFoundError`）、`matchResults.js`、`scheduledTasks.js`；测试为 `node --test` 风格（用 `http.defaults.adapter` 记录请求）。
- 已有可复用件：`describeCronSafely`（`src/components/cron/cronText.js`）用于 cron 中文描述；`STATUS_COLORS`（`src/diff/constants.js`）四态色板与本页状态枚举同键。

## Goals / Non-Goals

**Goals:**

- 接入服务端接口完成两个新页面，页面行为逐条对齐 `specs/task-log-list` 与 `specs/task-log-detail`
- 与 `MatchResultList` 共用同一套地址状态与选项加载模式，不发明新范式
- 详情页把 `DiffRunDetail` 的每个字段都落到可见位置，空值有明确占位

**Non-Goals:**

- 不改服务端、不改 `matchResults.js` 既有导出、不动 `App.vue` 顶部导航
- 不做轮询、不做写操作、不做导出/复制等附加能力
- 不重构 `MatchResultList` 去复用本次新增的选项封装（避免回归）

## Decisions

### D1: 两条懒加载路由，入口放在定时任务页页头

- `src/router/index.js` 增加 `/task-logs`（name `task-log-list`）与 `/task-logs/:id`（name `task-log-detail`，`props: true`），均懒加载；未知路径仍重定向到 `/match-results`。
- `ScheduledTaskList.vue` 页头 `.actions` 内在「刷新」左侧加一个普通按钮「任务日志」，`@click` 走 `router.push({ name: 'task-log-list' })`。不改动已有筛选、刷新、新建的排布与行为。
- 备选：把入口放 `App.vue` 顶部导航——被需求明确否定（入口在定时任务顶部）。

### D2: 新增 `src/api/taskLogs.js` 承载本页所需全部接口与派生常量

模块内容：

- 常量：`DEFAULT_LIMIT = 20`、`MAX_LIMIT = 200`、`STATUS_VALUES = ['pending','processing','completed','failed']`、`STATUS_LABELS`（运行语义：待执行/执行中/已完成/失败）、`TRIGGER_LABELS`（手动/定时），以及各过滤字段的后端长度上限（`job_type` 32、`biz_scope`/`biz_type` 128、`biz_name` 255）。
- 纯函数：`normalizeStatus`（非法/空回落空串）、`normalizeJobType`/`normalizeBizScope`/`normalizeBizType`/`normalizeBizName`（去空白 + 截断）、`pageToPageNum`、`buildListParams`（空白参数一律省略，`pageSize` 夹到 1..200）、`statusLabel(status)`/`triggerLabel(trigger)`（未知取值回退原值）、`formatDuration(startedAt, finishedAt)`（见 D7）。
- 接口：`listTaskLogs({page,size,status,jobType,bizScope,bizType,bizName,signal})` → `GET /diff-runs`，返回归一后的 `{total, rows}`；`getTaskLog(id, {signal})` → `GET /diff-runs/{id}`；`listRunJobTypes()`、`listRunBizScopeOptions(jobType)`、`listRunBizTypeOptions(jobType)`、`listRunBizNameOptions(jobType)` → 四个 `/diff-run-options/*` 封装，统一返回 `Array<{value,label}>`。
- 测试 `src/api/taskLogs.test.js`：用 `http.defaults.adapter` 记录请求，覆盖参数拼装（五参省略/大小写不敏感归一/夹紧上限）、状态归一、标签回退、四个选项接口的路径与 `job_type` 收窄、详情 404 归一。

选项封装的复用取舍：`matchResults.js` 已有 `listRunJobTypes` / `listRunBizScopeOptions`，但缺少 `biz-types` / `biz-names`。本次**不修改** `matchResults.js`，四个封装都放在 `taskLogs.js`（两个薄封装重复是知情代价）。备选：抽 `runOptions.js` 并让 `matchResults.js` 再导出——会改动现有页面依赖与单测，收益不抵风险。

### D3: 列表页「地址即状态」照搬现有范式

- query 键：`status`、`job_type`、`biz_scope`、`biz_type`、`biz_name`、`page`、`size`；`toQuery` 对缺省值不写回；`watch(route.query)` 比对全部 7 个键后 `router.replace` 规范化；`updateQuery` 用 `router.push` 新增历史。
- 五个过滤控件的取值只有在下拉选择时进地址；`biz_*` 的值取选项的 `label`（名称），与 `MatchResultList` 的账号处理一致（`value` 是业务编号但过滤参数比名称）。
- 选项加载：挂载时取任务类型选项；`watch(state.jobType)` 触发三级业务选项取数，按 `jobType` 为 key 做缓存 + 在途去重 + 序号防旧响应覆盖（沿用 `MatchResultList.ensureBizScopes` 的写法，扩展到三个维度）。
- **不级联也不清空**：切换任务类型只刷新选项并立即取列表，不因新选项里没有旧业务取值而清空过滤；地址里的取值不在选项中时向选项数组补一个同名项以回显。理由：后端选项接口只接受 `job_type`，不做父子级联，前端凭残缺选项替用户删条件会造成「条件被悄悄改掉」。
- 每个下拉左侧保留灰色小字标题（状态/任务类型/账号/二级业务/三级业务），`aria-label` 含标题文案；下拉加 `filterable` 便于名称很长时输入检索。

### D4: 列表列与展示派生

- 列：序号（按页与条数派生）、编号（mono，`title` 提示运行编号）、状态（`el-tag`，色板取 `STATUS_COLORS`，文案取 `STATUS_LABELS`）、触发方式、任务类型、账号（`biz_scope`）、开始时间、结束时间、运行时长（派生，见 D7）、创建时间、操作（`fixed: 'right'`）。
- 任务类型展示：`record.job_name` 优先 → 运行记录任务类型选项的 `label` → 原始 `job_type`；空值单元格统一占位「—」。
- 时间统一 `toLocaleString('zh-CN', { hour12: false })`（同现有 `formatTime`）。
- 空态文案区分：加载中 / 取数失败 / 有条件无命中（列出当前条件并提示恢复「全部」）/ 真的没有日志。
- 行内「查看详情」无状态门槛，跳转写法：`router.push({ name: 'task-log-detail', params: { id }, query: toQuery(explicitState) })`。

### D5: 详情页按「区块」承载 `data` 全字段

页面顶部栏：`← 返回列表`（`router.push({ name: 'task-log-list', query: route.query })`）、`运行 #id`、状态标签、触发方式、右侧「刷新」按钮。

正文按区块顺序（Element Plus `el-descriptions` / `el-table` / `<pre>`）：

1. **基本信息**：`id`、`status`、`trigger`、`schedule_id`、`job_type`、`job_name`、`biz_scope`、`biz_scope_id`、`biz_type`、`biz_type_id`、`biz_name`、`biz_name_id`、`group_id`、`request_key`、`started_at`、`finished_at`、运行时长（派生，见 D7）、`created_at`、`updated_at`。
2. **失败原因 / 说明**：`error` 与 `note` 各自成块，`white-space: pre-wrap` 保留换行，空时显示「—」。
3. **参数快照**：`params_snapshot.schedule_name`、`params_snapshot.cron`（中文描述用 `describeCronSafely`，解析失败回落原值，并保留原始表达式）、`params_snapshot.params` 以 `JSON.stringify(params, null, 2)` 放进等宽 `<pre>`；`params_snapshot` 为空时区块仍显示空态说明。
4. **落库计数**：`counts` 八项以网格展示中文名称 + 数值，缺失按 0（常量数组 `COUNT_FIELDS` 定义顺序与名称）。
5. **匹配结论编号**：`match_result_ids` 逐个渲染为 `RouterLink` 到 `match-result-detail`（不设门槛，结论不可渲染由结论详情页既有 404 说明承接）；空数组显示「无」。
6. **被拒篇目**：`rejected.total` 与 `rejected.items` 表格（`input_article_id`、`reason`），空列表显示「无」。
7. **分析期问题**：`analysis_issues.warnings` 与 `analysis_issues.errors` 两条列表分列展示，空显示「无」；错误非空不改运行状态展示。

状态处理：加载中用 `v-loading`；`NotFoundError` 走 `el-result icon="warning"`「任务日志不存在」+ 返回列表；其它错误走 `el-result icon="error"` + 重试 + 返回列表；`seq` + `AbortController` 防竞态，与 `MatchResultDetail` 相同。

备选：把 7 个区块拆成多个子组件——字段都是纯展示、无交互，单文件内按区块组织更易核对「字段一个不少」，不拆。

### D6: 测试与验证范围

- 新增 `src/api/taskLogs.test.js`（见 D2），前端无组件单测先例，页面行为靠联调验证。
- 联调走真实后端：列表默认、五条件叠加、分页与每页条数、地址直达/非法值规范化、任务日志入口按钮、行内进详情、结论编号跳转、404 编号直达、详情刷新与返回恢复。

### D7: 运行时长由起止时间在前端派生

- 纯函数 `formatDuration(startedAt, finishedAt)` 放 `taskLogs.js`：用 `Date` 解析两端时间（`started_at`/`finished_at` 为无时区 ISO 串，两端本地解析差值不变），`finished_at - started_at` 换算可读中文时长；最多展示两级单位：`<1 分钟` 为「N 秒」（`0 < 时长 < 1 秒` 为「不到 1 秒」、恰好 `0` 为「0 秒」），`<1 小时` 为「N 分 N 秒」，`<1 天` 为「N 小时 N 分」，其余为「N 天 N 小时」，低一级为 0 时省略。
- 任一时间缺失、无法解析或 `finished_at < started_at` 时返回空串，由视图回退占位「—」（与 `statusLabel` 返回空串、视图 `|| '—'` 的风格一致）；待执行/执行中记录 `finished_at` 为空，自然落到「—」。
- 列表在结束时间与创建时间之间加列（宽 110，`time` 灰字）；详情在基本信息「结束时间」后与创建时间前加「运行时长」一项（19 项）。
- 备选：服务端在 `DiffRunLogItem`/`DiffRunDetail` 新增 `duration_ms` 字段——需改动后端并升级接口契约，且两仓都需回归，抵不上几行纯函数的收益，否决。

## Risks / Trade-offs

- [选项列表可能很长（业务名称多）] → 三个业务下拉加 `filterable` 输入过滤；服务端不支持模糊检索，输入只做本地过滤，选项取不到时仍可在地址里手填取值回显。
- [切换任务类型后已选业务名称可能造成恒空结果] → 这是「不静默改条件」的代价；空态文案明确列出当前条件并提示恢复「全部」，用户可自行清空。
- [`job_name` 快照与流程注册表当前名称可能不一致] → 列表按规格优先展示快照；这是运行时的历史事实，不做归一。
- [详情页字段多、页面长] → 用 `el-descriptions` 两列与紧凑区块控制高度，区块标题固定，便于扫读。
- [与 `matchResults.js` 的选项封装存在两处薄重复] → 已知代价，换取不动既有页面与单测；后续若两个页面共同演进再抽公共模块。

## Migration Plan

纯客户端增量变更：新增 `taskLogs.js`、两个视图与路由，修改 `ScheduledTaskList.vue` 页头按钮；无数据迁移、无破坏性接口变更。回滚 = 删除新增文件、还原 `router/index.js` 与 `ScheduledTaskList.vue` 的按钮。

## Open Questions

（无）
