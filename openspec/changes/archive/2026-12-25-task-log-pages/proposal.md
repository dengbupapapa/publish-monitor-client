# Proposal

## Why

服务端（publish-compliance-monitor）已提供运行日志列表（`GET /diff-runs`）、运行详情（`GET /diff-runs/{run_id}`）与筛选选项（`GET /diff-run-options/*`）三类接口，但客户端没有任何页面可以查看定时任务与手动触发的运行记录：定时任务触发后跑了什么、触发了哪些流程、落库多少行、产出了哪些结论编号、失败原因是什么，目前在界面上完全看不到。

## What Changes

- 新增「任务日志列表」页（`/task-logs`）：
  - 分页展示运行日志，数据取自 `GET /diff-runs`，沿用现有列表页「地址即状态」范式（过滤与分页折进 URL query）
  - 五个过滤条件：状态（四态）、任务类型、账号（一级业务名称）、二级业务名称、三级业务名称；选项取自 `GET /diff-run-options/*`，空白等于不传
  - 每行提供「查看详情」入口
- 新增「任务日志详情」页（`/task-logs/:id`）：
  - 数据取自 `GET /diff-runs/{run_id}`，**响应 `data` 下的全部字段都展示**：基本信息、参数快照、落库计数、匹配结论编号、被拒篇目、分析期问题、失败原因与说明
  - 返回列表时带回列表的过滤与分页
- 定时任务页页头新增「任务日志」入口按钮，跳转到任务日志列表
- 新增 API 模块 `src/api/taskLogs.js`（列表 / 详情 / 四个选项接口），并补齐 `matchResults.js` 缺失的 `biz-types` / `biz-names` 选项封装（或并入新模块，见 design）
- 路由注册两个懒加载页面

不做（明确排除）：

- 不改服务端任何接口与数据结构
- 不提供手动触发运行、重新执行、删除运行记录等写操作（服务端也没有对应端点）
- 详情页不做自动轮询刷新（只提供手动刷新按钮）
- 顶部导航栏不新增入口（入口按需求放在定时任务页页头）

## Capabilities

### New Capabilities

- `task-log-list`: 任务日志列表页——服务端分页与五个过滤条件、地址即状态、行内进入详情
- `task-log-detail`: 任务日志详情页——按详情接口 `data` 全量展示运行记录，返回列表保留过滤与分页

### Modified Capabilities

- `scheduled-task-list`: 页头新增「任务日志」入口按钮，点击进入任务日志列表页

## Impact

- 代码：新增 `src/api/taskLogs.js`（含单测 `taskLogs.test.js`）、`src/views/TaskLogList.vue`、`src/views/TaskLogDetail.vue`；修改 `src/views/ScheduledTaskList.vue`（页头入口按钮）、`src/router/index.js`（两条路由）
- API：依赖服务端 `GET /diff-runs`、`GET /diff-runs/{run_id}`、`GET /diff-run-options/{job-types,biz-scopes,biz-types,biz-names}`，均已存在，无需服务端改动
- 依赖：不新增任何第三方依赖
