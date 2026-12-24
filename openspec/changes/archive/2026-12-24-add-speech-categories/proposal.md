# Proposal

## Why

后端结论的差异记录已经带有 `non_body_type`（是否正文）、`speech`（言论是否不当）与 `speech_reason`（判定原因）三个判定字段，但前端列表与详情仍只把它们当作普通的新增/删除/修改处理：非正文段的头尾附加内容会混进方向统计，疑似不当言论和无法判定的言论也无法在列表结果列一眼识别。本次改动把这三类判定纳入列表与详情共用的结果类别体系。

## What Changes

- 新增统一的记录类别判定：`risky` →「疑似不当言论」，`unclear` →「不确定的言论」，`non_body_type == other` 且 `speech` 为 `safe` 或为空 →「非正文」，其余记录保持原有的「新增 / 删除 / 修改」。
- 列表「结果」列扩展计数类别：原方向计数排除「非正文」记录；「疑似不当言论」以区别于「删除」的红色呈现，「不确定的言论」以黄色呈现；一条结论的所有记录都被排除时结果列显示「一致」。
- 详情记录列表不再排除任何记录，而是按统一类别改标：相关记录的类型描述改为对应类别文案，并同步更换卡片徽标、行悬停标签、高亮与连线的主题色（疑似不当言论红、不确定的言论黄、非正文灰）。
- 详情记录卡在 `speech` 为 `risky` 或 `unclear` 时展示 `speech_reason` 原因文案，列表不展示原因。
- 同步更新结果汇总与记录视图的单元测试。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `match-result-list`: 列表结果列新增「疑似不当言论」「不确定的言论」两类计数，排除「非正文」记录的原有方向计数，并约定新类别配色与全排除时的回退展示。
- `match-result-detail`: 详情记录按 `speech` / `non_body_type` 改标类型、更换主题色并展示言论判定原因；记录列表保留全部记录不再排除。

## Impact

- 受影响的代码：`src/diff/records.js`（分类、列表汇总、详情记录视图）、`src/diff/constants.js`（类别文案与颜色）、`src/views/MatchResultList.vue`、`src/components/diff/RecordCard.vue`、`src/components/diff/DiffWorkspace.vue`、`src/diff/rowTags.js` 及 `src/styles/diff.css`。
- 不受影响：后端接口与返回结构、请求参数、筛选/分页/关注集语义、对比行的对齐与高亮注入算法。
- 依赖：无新增依赖。
