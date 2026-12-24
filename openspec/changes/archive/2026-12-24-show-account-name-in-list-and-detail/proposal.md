# Proposal

## Why

列表与详情目前只看得到两侧稿件名与时间，看不出这条结论属于哪个公众号；同一批运行往往覆盖多个公众号，使用者需要在列表逐行识别、在详情就近确认这一条来自哪个公众号。公众号名（`biz_scope`）已经随结论落库并在列表接口顶层下发，但两个页面都没有展示位，详情接口也未返回该字段。

## What Changes

- **对比列表新增「公众号名」列**：列顺序变为「编号、公众号名、发布稿件名、发布时间、审核完成稿件名、审核完成时间、结果、状态、创建时间、详情」；公众号名紧随编号之后，等宽截断并在悬停时给出完整名称。
- **对比详情顶部展示公众号名**：放在详情页顶部页头（与返回列表、坐标版本同一区域），不随正文滚动；不放入左右稿件表头，不新增行、不参与逐行对齐与高亮。
- **字段取接口顶层 `biz_scope`**：公众号名取接口返回的顶层 `biz_scope`（该条结论所属运行落库的 1 级业务名称快照）；列表页的「账号」筛选也按该字段过滤，但展示 MUST 取每行返回值，不由筛选状态拼出或覆盖。
- **缺失降级**：公众号名缺失或为空时，列表列与详情页头显示统一占位符 `—`，MUST NOT 隐藏该行、留空塌陷或改动其它列与页头内容。
- 仅扩展读接口响应：列表项顶层 `biz_scope` 后端已返回（commit `a421f91`）；详情预览顶层需补 `biz_scope`；过滤、分页、结果列判定、详情术语与交互均不变。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `match-result-list`: 列表项列顺序在「编号」之后新增「公众号名」列，并约束其取值来源、截断与缺失占位。
- `match-result-detail`: 详情页顶部页头展示公众号名，并约束缺失占位及不放入稿件表头、不参与对齐/高亮/连线。

## Impact

- 前端：`src/views/MatchResultList.vue`（列定义、单元格渲染、表格 `scroll.x`）、`src/views/MatchResultDetail.vue`（顶部页头公众号名）、`scripts/preview-stub.mjs` 与 `src/diff/fixtures/*.json`（样例补字段）、`README.md`。
- 接口与后端（配对仓库 `E:\dev\example-langchain\publish-compliance-monitor`）：列表项顶层 `biz_scope` 已在 `src/server/schemas.py` 与 `src/server/crud.py` 实现，无需再改；详情 `get_match_result_detail` 需按 `match.run_id` 关联 `diff_run.biz_scope`，并在 `MatchResultPreview` 顶层下发 `biz_scope`。后端仓库需同步开一个对应的 change。
- 规格：`openspec/specs/match-result-list/spec.md`、`openspec/specs/match-result-detail/spec.md`（经本次变更增量规格更新）；后端仓库的对应规格按其自身流程更新。
