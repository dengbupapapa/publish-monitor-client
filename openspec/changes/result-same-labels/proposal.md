# Proposal

## Why

结论列表「结果」列目前把两种含义不同的结论都显示为同一个「一致」：两侧差异记录清单为空（真正完全一致），以及存在差异记录但全部被 `non_body_type` 排除后无可计数记录（仅正文一致）。使用者无法从结果列区分二者，且「一致」本身没有点明比对范围。改为「完全一致」并单独给出「正文一致」，让结果列如实反映判定来源。

## What Changes

- 「差异记录清单为空」的结论，结果列文案由「一致」改为「完全一致」。
- 新增判定分支：存在差异记录、但全部按 `non_body_type` 排除（`non_body_type` 为 `other` 且 `speech` 不是 `risky` / `unclear`，即归类为「非正文」）后没有可计数记录时，结果列显示「正文一致」，而不是「完全一致」。
- 该分支沿用既有兜底链路：只有「未匹配/内部稿件缺失」「未完成比对」「待核查」「核查中」「核查失败」都不命中时才进入；不新增 `matched === 1` 守卫，保持现有「记录全被排除时不判疑似审核未完成」的语义。
- 统一类别优先级不变：`non_body_type` 为 `other` 但 `speech` 为 `risky` / `unclear` 的记录仍进入计数，不会落入「正文一致」。
- 「完全一致」与「正文一致」沿用同一视觉形态（灰色纯文本，不套标签），仅在展示文案与内部判定类型上区分。
- 以下保持不变：详情页「两侧一致」相关文案、页头勾选项文案与其悬停依据说明、后端接口字段与 `scope` 过滤语义、结果列其它分支的文案与配色。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `match-result-list`: 结果列「一致」判定拆分为「完全一致」（无差异记录）与「正文一致」（记录全部按 `non_body_type` 排除）两个分支，更新相关约束句与场景。

## Impact

- 代码：`src/diff/records.js`（结果列固定文案表与 `changeSummary` 兜底分发、tone 类型注释）、`src/views/MatchResultList.vue`（结果列灰色文本分支覆盖两种一致类型）、`src/diff/records.test.js`（两个用例的期望文案与 tone）。
- 规范：`openspec/specs/match-result-list/spec.md` 的「列表项必须展示序号、两侧稿件名与结论结果」需求随 delta 合并更新。归档顺序假设：待归档的 `rename-speech-risky-label` 先归档，本 delta 正文沿用其「可疑言论」措辞。
- 接口与数据：无后端改动，不涉及请求参数、分页、总数与过滤条件。
- 验收：可用真实数据，或给 `scripts/preview-stub.mjs` 增加一条记录全部为非正文的列表样本（受环境变量开关控制，缺省不改既有样本）查看「正文一致」。
