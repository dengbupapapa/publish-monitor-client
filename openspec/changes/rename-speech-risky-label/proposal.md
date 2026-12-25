# Proposal

## Why

记录类别 `speech` 为 `risky` 的展示名目前为「疑似不当言论」，措辞带有较强的结论倾向且字数偏长。统一改为更中性简短的「可疑言论」，让列表结果列计数、详情记录卡徽标与行悬停标签使用同一新版本文案。

## What Changes

- 将展示名「疑似不当言论」统一替换为「可疑言论」，覆盖：列表页结果列的类别计数、详情页记录卡徽标与原因区、对照区行悬停标签。
- 仅变更面向用户的展示文案；内部类别键 `speechRisky`、CSS 类与变量名（`--pm-speech-risky` 等）、接口字段 `speech: risky` 保持不变。
- 「可疑言论」沿用既有的红色主题色，且仍与「删除」的红色在色值上可区分。
- 其余类别（「不确定的言论」「非正文」「新增」「删除」「修改」）与「疑似审核未完成」等其它含「疑似」字样文案保持不变。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `match-result-list`: 结果列类别计数中的「疑似不当言论」改为「可疑言论」，含相关说明文案与场景。
- `match-result-detail`: 记录类别派生、记录列表与行悬停标签中的「疑似不当言论」改为「可疑言论」，含相关场景。

## Impact

- 代码：`src/diff/constants.js` 的 `KIND_LABELS.speechRisky`（唯一文案源，列表与详情共用）。
- 测试：既有断言基于类别键而非中文文案，无需改动。
- 规范：`openspec/specs/match-result-list/spec.md` 与 `openspec/specs/match-result-detail/spec.md` 中引用该文案的说明将随变更同步更新。OpenSpec delta 的 MODIFIED 块要求保留既有场景名，因此两个场景标题（「疑似不当言论与不确定的言论计数」「疑似不当言论改标主题色」）保留原名，其 WHEN/THEN 内容已改为「可疑言论」。
- 接口与数据：无影响，不涉及后端字段、请求参数与配色逻辑。
