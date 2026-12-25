# Tasks

## 1. 任务日志 API 模块

- [x] 1.1 新建 `src/api/taskLogs.js`：定义常量（`DEFAULT_LIMIT=20`、`MAX_LIMIT=200`、`STATUS_VALUES`、`STATUS_LABELS`、`TRIGGER_LABELS`、各过滤字段长度上限）、纯函数（`normalizeStatus` / `normalizeJobType` / `normalizeBizScope` / `normalizeBizType` / `normalizeBizName` / `pageToPageNum` / `buildListParams` / `statusLabel` / `triggerLabel`）与接口（`listTaskLogs` → `GET /diff-runs`、`getTaskLog` → `GET /diff-runs/{id}`、`listRunJobTypes` / `listRunBizScopeOptions` / `listRunBizTypeOptions` / `listRunBizNameOptions` → 四个 `/diff-run-options/*`）；验证：`pnpm test` 通过且既有 `matchResults.test.js` / `scheduledTasks.test.js` 不受影响
- [x] 1.2 新建 `src/api/taskLogs.test.js`（node:test，风格对齐 `scheduledTasks.test.js`，用 `http.defaults.adapter` 记录请求）：覆盖 `buildListParams` 五个过滤参数的省略与传递、`pageSize` 夹紧到 1..200、`status` 非法值归一为空、四个业务名归一化的去空白与截断、标签对未知取值的回退、列表与详情的 URL 与参数、详情 404 归一为 `NotFoundError`、四个选项接口的路径与 `job_type` 收窄；验证：`pnpm test` 全绿

## 2. 任务日志列表页

- [x] 2.1 新建 `src/views/TaskLogList.vue`：按 design D3/D4 实现「地址即状态」（query 键 `status`/`job_type`/`biz_scope`/`biz_type`/`biz_name`/`page`/`size`，缺省不写回、非法值 `router.replace` 规范化、改动条件回第一页）、五个带灰色小字标题的可搜索下拉（选项按 `job_type` 缓存与防旧响应，地址里不在选项中的取值补项回显、不级联不清空）、表格十列（含右侧固定操作列与空值占位）、`el-pagination`、加载/失败重试/有条件无命中/无数据四类空态、刷新按钮重取列表与选项、每行「查看详情」携带当前 query 进详情；验证：`pnpm build` 通过，`pnpm dev` 联调真实后端走通五条件叠加、翻页与每页条数、地址直达与非法值规范化、页码越界回落
- [x] 2.2 修改 `src/router/index.js` 注册 `/task-logs`（name `task-log-list`）与 `/task-logs/:id`（name `task-log-detail`，`props: true`）懒加载路由（此时详情视图可先占位再由 3.1 补齐），并修改 `src/views/ScheduledTaskList.vue` 页头在「刷新」左侧新增「任务日志」按钮跳转列表；验证：`pnpm build` 通过，定时任务页按钮点击进入任务日志列表，既有筛选/刷新/新建行为与排布不变

## 3. 任务日志详情页

- [x] 3.1 新建 `src/views/TaskLogDetail.vue`：按 design D5 实现 `getTaskLog` 取数与 `seq` + `AbortController` 防竞态、顶部栏（返回列表带回 `route.query`、运行编号、状态标签、触发方式、刷新）、七个区块展示 `data` 全字段（基本信息、失败原因与说明、参数快照含 cron 中文描述与格式化 params、八项落库计数、可点击的匹配结论编号链接、被拒篇目总数与明细表、分析期告警与错误分列）、单值为空显示「—」、列表为空显示「无」且区块不隐藏、加载/`NotFoundError`/失败重试三种状态；验证：`pnpm build` 通过，`pnpm dev` 联调逐项核对字段齐全、结论编号可跳转结论详情、不存在编号与返回列表恢复过滤页码

## 4. 集成验证

- [x] 4.1 启动后端与 `pnpm dev`，按 `specs/task-log-list`、`specs/task-log-detail`、`specs/scheduled-task-list` 的全部场景逐条走查（含空态、失败态、刷新、地址分享与后退），运行 `pnpm test` 与 `pnpm build` 全绿，并执行 `openspec validate task-log-pages --strict`

## 5. 列表与详情的运行时长派生数据

- [x] 5.1 在 `src/api/taskLogs.js` 新增纯函数 `formatDuration(startedAt, finishedAt)`（按 design D7：最多两级中文时长，低一级为 0 时省略；缺失/非法/结束早于开始返回空串），并在 `src/api/taskLogs.test.js` 覆盖秒/分/时/天、0 秒、不到 1 秒、单位省略与三类无效输入；验证：`pnpm test` 全绿
- [x] 5.2 `src/views/TaskLogList.vue` 在结束时间与创建时间之间新增「运行时长」列（宽 110，取 `formatDuration`，空串回退占位「—」）；验证：`pnpm build` 通过，真实数据行展示如「3 分 42 秒」且无时长记录显示「—」
- [x] 5.3 `src/views/TaskLogDetail.vue` 基本信息区块在「结束时间」后、创建时间前新增「运行时长」一项（同口径，空串回退「—」）；验证：`pnpm build` 通过，联调详情展示与列表口径一致
- [x] 5.4 联调验证：列表与详情运行时长展示一致、空或异常占位正确，运行 `pnpm test` 与 `pnpm build` 全绿，并执行 `openspec validate task-log-pages --strict`
