# Tasks

## 1. 运行概要纯函数与单测

- [x] 1.1 `src/api/taskLogs.js`：新增并导出 `runSummaryItems(record)`（按「分析错误 → 分析警告 → 存储失败 → 运行失败」固定顺序返回有数据的项，`analysis_issues` / `persist_rejections` 为 `null` 或非对象时按空处理，`persist_rejections.total` 仅有限正数才收录，`error` 去空白后非空才收录且无计数）与 `hasSnapshotData(snapshot)`（对象存在且任意键有值：非 `null`/`undefined`、非空白字符串、非空数组、递归非空对象）；验证方式：两函数带完整 JSDoc 且 `node --check src/api/taskLogs.js` 通过
- [x] 1.2 `src/api/taskLogs.test.js`：为 `runSummaryItems` 补齐四类齐全顺序、仅部分有数据、全空/null/缺失/非对象、计数为 0 不展示、`error` 为纯空白不展示等用例；为 `hasSnapshotData` 补齐 `null`、空对象、全空值对象（`{params:{}, cron:null}`）、含 `origin` 等任意键有值、嵌套空对象等用例；验证方式：运行 `npm test` 全部通过

## 2. 列表页运行概要列与一级业务命名

- [x] 2.1 `src/views/TaskLogList.vue`：在 `columns` 的 `status` 之后插入「运行概要」列（固定宽度约 160），单元格按 `runSummaryItems(record)` 逐行渲染（分析错误/运行失败用错误色，分析警告/存储失败用警示色，`运行失败` 可带 `title` 显示 error 原文），列表为空时渲染「—」占位；验证方式：`npm run build` 通过，列表页表头「运行概要」紧跟「状态」且空概要行显示「—」
- [x] 2.2 `src/views/TaskLogList.vue`：将列标题「账号」、筛选标签与 `aria-label`「账号」、`emptyDescription` 中的「账号「…」」统一改为「一级业务」，其余请求参数（`biz_scope`）与地址 query 键保持不变；验证方式：`npm run build` 通过，页面筛选区、表头与筛选无命中空态文案均显示「一级业务」且不再出现「账号」

## 3. 详情页布局调整

- [x] 3.1 `src/views/TaskLogDetail.vue`：基本信息区块保留全部现有字段，仅把「账号 / 账号编号」标签改为「一级业务 / 一级业务编号」；验证方式：`npm run build` 通过，详情页基本信息标签正确且无「账号」文案
- [x] 3.2 `src/views/TaskLogDetail.vue`：删除「失败原因与说明」「落库计数」「旧被拒篇目」「旧分析期问题」区块及对应 `countItems`/`COUNT_FIELDS`/`paramsText`/cron 拆解逻辑与 `describeCronSafely` 导入；在基本信息之后按顺序以 `v-if` 条件渲染：参数快照（`hasSnapshotData(payload.params_snapshot)` 时用 `JSON.stringify(..., null, 2)` 展示完整 JSON）、运行失败（`error` 去空白非空）、分析错误（`errors.length > 0`，标题「分析错误（n）」逐条列出）、分析警告（`warnings.length > 0`，标题「分析警告（n）」逐条列出）、存储失败（读取详情接口 `rejected.total` 与 `rejected.items`，标题「存储失败（n）」，明细展示 `input_article_id` 与 `reason`）、匹配结论编号（`matchResultIds.length > 0` 才渲染，编号仍可点击跳转）、诊断数据（`diagnostics` 非数组按空数组，非空时标题「诊断数据」逐条列出）；无数据区块不渲染且不显示「无」占位；清理不再使用的样式（`cron-cell`/`cron-raw`/`count-grid`/`count-card`/`rejected-summary` 等）；验证方式：`npm run build` 通过，在既有运行记录上确认各处 `v-if` 条件与区块顺序符合 delta 规格
- [x] 3.3 `src/views/TaskLogDetail.vue`：确认分析错误非空不会把运行状态渲染成失败、`analysis_issues` 缺失或 `null` 时按空数组处理、`rejected`/`diagnostics` 字段缺失不抛错；验证方式：用仅含基本信息的旧记录与含异常数据的记录各打开一次详情，页面均正常渲染且无控制台错误

## 4. 集成验收

- [x] 4.1 运行 `npm test` 与 `npm run build` 均通过；验证方式：两条命令退出码为 0
- [x] 4.2 用真实数据走查列表与详情：列表「运行概要」按四类顺序按需展示且全空为「—」、列名/筛选/空态为「一级业务」；详情区块顺序为基本信息 → 参数快照 → 运行失败 → 分析错误 → 分析警告 → 存储失败 → 匹配结论编号 → 诊断数据，无数据区块隐藏，参数快照为完整 JSON，不再出现落库计数、说明与旧被拒篇目/分析期问题区块；验证方式：浏览器逐项核对截图或页面结果
- [x] 4.3 运行 `openspec validate task-log-run-summary --strict` 通过；验证方式：命令退出码为 0
