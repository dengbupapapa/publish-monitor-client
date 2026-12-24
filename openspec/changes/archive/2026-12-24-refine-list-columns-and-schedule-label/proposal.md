# Proposal

## Why

对比列表缺少两侧稿件的时间信息，使用者无法在列表中直接判断发布与审核完成的时间先后；同时列表中的「内部稿件名」「疑似未审」与定时任务表单中的「账号」表述与业务语义不够贴合，需要统一为更明确的业务叫法。

## What Changes

- **对比列表新增两列**：按「编号、发布稿件名、发布时间、审核完成稿件名、审核完成时间、结果、状态、创建时间、详情」展示；发布时间取发布稿件的 `source_post_time`，审核完成时间取内部稿件的 `source_complete_time`，缺失时显示占位符 `—`。
- **对比列表文案调整**：列名「内部稿件名」改为「审核完成稿件名」；结果列「疑似未审」改为「疑似审核未完成」；列表页内与之配套的勾选项文案「仅看疑似未审或有差异」、空态提示中的同名说法同步改为「疑似审核未完成」；内部稿件缺失时，审核完成稿件名列的占位文案「（无内部稿件）」改为「未找到审核完成稿件」。
- **定时任务表单字段文案调整**：新增与编辑共用的表单中，`biz_scope` 字段的标签「账号」改为「公众号」，占位符与必填校验提示同步改为「请输入公众号」。
- 详情页现有「内部稿件」术语、定时任务列表列名与其余未提及文案保持不变。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `match-result-list`: 列表项列顺序与展示新增发布时间、审核完成时间两列；列名与结果列及列表内相关文案更新为「审核完成稿件名」「疑似审核未完成」。
- `scheduled-task-list`: 创建与编辑表单中 `biz_scope` 字段的界面文案由「账号」改为「公众号」，必填校验提示同步更新。

## Impact

- 前端：`src/views/MatchResultList.vue`、`src/diff/records.js`、`src/components/schedule/ScheduledTaskForm.vue`、`src/api/scheduledTasks.js`，以及受影响单测 `src/diff/records.test.js`、`src/api/scheduledTasks.test.js`、`README.md`。
- 接口与后端：无接口变更；后端列表接口已返回 `input.source_post_time` 与 `reference.source_complete_time`，提交字段仍为 `biz_scope`，无需修改后端。
- 规格：`openspec/specs/match-result-list/spec.md`、`openspec/specs/scheduled-task-list/spec.md`（经本次变更增量规格更新）。
