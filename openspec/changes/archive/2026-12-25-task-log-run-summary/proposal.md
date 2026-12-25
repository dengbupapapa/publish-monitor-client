# Proposal

## Why

运行日志列表目前只展示状态、类型、业务范围与时间，使用者要判断一次运行是否「有异常」必须逐条点进详情；而详情页又平铺了参数快照、落库计数、被拒篇目、分析期问题、失败原因等多个区块，核心异常信息（运行失败、分析错误/警告、存储失败、诊断）淹没在大量结构性数据里。后端已补齐 `analysis_issues`、`persist_rejections`、`diagnostics` 等字段，前端需要把「运行概要」前置到列表，并把详情收敛为以异常与关键字段为主的布局。

## What Changes

- **列表新增「运行概要」列**，位于「状态」列之后，按行汇总四类异常，仅展示有数据的项：`分析错误（n）`（`analysis_issues.errors.length`）、`分析警告（n）`（`analysis_issues.warnings.length`）、`存储失败（n）`（`persist_rejections.total`）、`运行失败`（`error` 非空）。四项皆无时展示占位符「—」。
- **列表与详情统一业务命名**：列表的「账号」列名、筛选标签与空态提示文案改为「一级业务」；详情基本信息中的「账号 / 账号编号」标签改为「一级业务 / 一级业务编号」。二级业务、三级业务命名不变。
- **详情区块重排并改为按需展示**：保留「基本信息」；其余区块按「参数快照 → 运行失败 → 分析错误 → 分析警告 → 存储失败 → 匹配结论编号 → 诊断数据」排列，除基本信息外均在有数据时才渲染整个区块。
  - 参数快照 `params_snapshot`：改为格式化后的完整 JSON 展示；快照存在且任意键有值（非 `null`、非空串、非空对象/数组）才展示。
  - 运行失败：`error` 非空才展示。
  - 分析错误（n）/ 分析警告（n）：分别取 `analysis_issues.errors` / `analysis_issues.warnings`，列表非空才展示并逐条列出。
  - 存储失败（n）：取详情接口映射后的 `rejected.total` 与 `rejected.items`（条目含 `input_article_id`、`reason`），有数据才展示。
  - 匹配结论编号：`match_result_ids` 非空才展示，编号仍可点击跳转结论详情。
  - 诊断数据：取详情接口新增的 `diagnostics` 字符串数组，非空才展示并逐条列出。
- **详情移除以下区块/内容**：落库计数 `counts`、旧「被拒篇目」独立区块（并入「存储失败」）、旧「失败原因与说明」中的 `note`（与 `analysis_warnings` 重复）与固定占位式 `error` 行（并入「运行失败」）、旧「分析期问题」区块（拆为分析错误/分析警告）。
- **旧参数快照三项拆解展示移除**：不再单独展示任务名称、cron 中文描述与流程参数，cron 中文描述依赖（`describeCronSafely`）不再被详情页使用。
- **BREAKING（相对现有规格）**：`task-log-detail` 原有「详情必须展示详情接口返回的全部字段」「参数快照、落库计数与摘要区块必须完整呈现」两条要求与本次布局直接冲突，需由本变更改写。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `task-log-list`: 新增「运行概要」列（位于状态列后、四类异常按需展示、全空显示「—」）；列表列名、筛选标签与空态提示中的「账号」统一改称「一级业务」。
- `task-log-detail`: 重写详情布局要求——基本信息保留并改标签；其余区块改为「有数据才展示」且固定顺序；参数快照改为完整 JSON 且任一键有值才展示；新增诊断数据区块；明确移除落库计数、旧被拒篇目、`note` 等展示要求。

## Impact

- 代码：
  - `src/api/taskLogs.js`（可放置运行概要提取/判定与参数快照非空判定的纯函数，并补 `taskLogs.test.js`）
  - `src/views/TaskLogList.vue`（新增「运行概要」列与单元格渲染；「账号」列名/筛选标签/空态文案改为「一级业务」）
  - `src/views/TaskLogDetail.vue`（重排区块、调整标签、新增/移除区块、参数快照改完整 JSON、按需渲染；移除 `describeCronSafely` 引用与相关样式）
- 规范：`openspec/specs/task-log-list/spec.md`、`openspec/specs/task-log-detail/spec.md` 随 delta 合并更新。
- 接口与数据：无后端改动。前端需按最新版后端字段形态读取：列表行 `analysis_issues` / `persist_rejections` 为原始 JSON（可为 `null`，条目键为 `subject`），详情为归一化后的 `analysis_issues`、`rejected`（条目键 `input_article_id`）与新增的 `diagnostics`。
- 验收：用真实数据或有 `analysis_issues` / `persist_rejections` / `error` / `diagnostics` 的运行记录走查；`npm test`、`npm run build` 通过。
