# Design

## Context

结果列的判定集中在 `src/diff/records.js` 的 `changeSummary(record)`：先按统一类别计数，再依次兜底匹配态、核查状态，最后落到固定文案表 `RESULT_TEXT`。表格渲染在 `src/views/MatchResultList.vue`，按 `record.result.tone` 三分：`same` 渲染为灰色纯文本 `.summary-same`，`counts` 渲染为内联计数，其余渲染为 `el-tag` + `el-tooltip`。

`changeSummary` 内部已有一个变量 `excludedOnly = (record.records || []).length > 0`，用于在记录全被 `classifyRecord` 排除为「非正文」时跳过「疑似审核未完成」。动机见 proposal.md，判定规则见 delta 规格。

## Goals / Non-Goals

**Goals:**
- 在现有兜底一致判定中区分「无差异记录」与「记录全被 `non_body_type` 排除」两种来源，分别展示「完全一致」「正文一致」。
- 保持两种一致的视觉形态、其它分支文案、配色与行为不变。

**Non-Goals:**
- 不改详情页「两侧一致」文案、页头勾选项文案与悬停依据说明。
- 不改 `classifyRecord` / `summarizeChanges` 的统一类别与计数口径，不改后端接口与 `scope` 谓词。
- 不新增 `matched === 1` 守卫或其它一致性判定条件。

## Decisions

1. **新增独立 tone `bodySame`，而不是只按来源改 `text`。**
   `RESULT_TEXT` 增加 `bodySame: { text: '正文一致', hint: '' }`，`same.text` 改为「完全一致」。`tone` 是本项目结果列唯一的渲染判别值，把两种语义合并到一个 `tone` 会迫使模板与后续逻辑靠比较中文文案来区分。
   - 备选：保留 `tone: 'same'` 只换文案——改动最小但语义丢失，不采用；给结果加 `variant` 字段——比多一个 `tone` 更绕，且要同时改模板两处，不采用。

2. **分发点放在 `changeSummary` 最后一条 return：`resultOf(excludedOnly ? 'bodySame' : 'same')`。**
   `excludedOnly` 的语义与既有「记录全被排除时不判疑似审核未完成」完全一致；`pending` / `processing` / `failed` 分支在它之前命中，所以「正文一致」只在已完成（或无状态字段）时出现。不加 `matched === 1` 守卫：否则 `matched !== 1` 且记录全为非正文的条目会退回「疑似审核未完成」，与既有规则和单测冲突。

3. **模板复用灰色文本样式：`MatchResultList.vue` 中 `same` 分支的条件扩展到 `same` 与 `bodySame` 两个 tone。**
   两者都走 `.summary-same` 纯文本，不新增 CSS；这两个 tone 不会进入 `RESULT_COLORS` 查询的 `el-tag` 分支，因此 `RESULT_COLORS` 无需新增键。

4. **测试与验收样本。**
   更新 `src/diff/records.test.js` 中「全部记录均为非正文」与「无记录」两处断言（期望文案与 tone）。验收「正文一致」需要一条记录全部为非正文的列表条目：优先用真实数据；需要本地样例时在 `scripts/preview-stub.mjs` 增加受环境变量开关（缺省关闭）的样本，不改 fixtures，避免影响既有断言基线。

## Risks / Trade-offs

- [delta 正文沿用「可疑言论」，而主规格仍是「疑似不当言论」] → 归档顺序上先归档待处理的 `rename-speech-risky-label`，再归档本变更；若颠倒顺序合并会把主规格措辞回退，需要人工对齐。
- [后端 `scope=warn` 仍包含「正文一致」的行（其差异记录非空）] → 规格已声明关注集以服务端定义为准，勾选项文案与悬停依据说明不改；如需将这类行排除出关注集，应回后端对齐谓词，另立变更。
- [`matched !== 1` 且记录全为非正文的异常组合也会显示「正文一致」] → 沿用 `excludedOnly` 既有语义，符合「通过 `non_body_type` 过滤后为一致」的口径；如需收紧须同时调整「不判疑似审核未完成」的规则，另立变更。
