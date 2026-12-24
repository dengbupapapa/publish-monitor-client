# Proposal

## Why

列表已展示发布时间与审核完成时间，但使用者必须逐行比对两侧时间才能看出「发布早于审核完成」这一情形，缺少一眼可辨的提示。在发布时间单元格里追加一枚标记，可以把这一时间关系直接呈现在列表上，且不改变任何过滤与结论口径。

## What Changes

- **发布时间列追加标记**：当发布稿件的发布时间严格早于内部稿件的审核完成时间时，在发布时间的内容后面追加一枚淡黄色 tag，文案固定为「早于审核完成时间」。
- **排布采用上下排**：发布时间在上，tag 换到下一行，列宽保持 `170px` 不变，表格横向滚动宽度不变；只有带 tag 的行会略微增高。
- **判定只看原始时间戳**：两侧时间都存在且可解析，且 `input.source_post_time` 早于 `reference.source_complete_time` 时显示；时间相等、晚于、任一侧缺失或无法解析、内部稿件缺失（`reference` 为 `null`）时不显示，也不显示占位标记。
- 标记只是展示增强：不改变结果列判定、匹配态、过滤、排序、分页与接口请求。
- 判定逻辑抽为纯函数并与既有列表辅助函数同处维护，配套单测；本地预览 stub 的样本行补上两侧时间字段以便浏览器验收。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `match-result-list`: 列表项展示要求新增「发布时间早于审核完成时间」时在发布时间单元格追加淡黄色 tag 的判定规则、缺失/相等时的边界与排布约束。

## Impact

- 前端：`src/views/MatchResultList.vue`、`src/diff/records.js`、`src/diff/records.test.js`、`scripts/preview-stub.mjs`、`README.md`。
- 接口与后端：无接口变更；后端列表接口已返回 `input.source_post_time` 与 `reference.source_complete_time`，无需修改后端。
- 规格：`openspec/specs/match-result-list/spec.md`（经本次变更增量规格更新）。
