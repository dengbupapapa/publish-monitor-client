# Tasks

## 1. 统一类别派生与主题色基础

- [x] 1.1 在 `src/diff/records.js` 新增并导出 `classifyRecord(row)`：按 `speech risky -> speechRisky`、`speech unclear -> speechUnclear`、`non_body_type other -> nonBody`、其余回退原始 `change_kind` 的顺序返回类别，并在 `src/diff/records.test.js` 增加覆盖优先级（risky 覆盖 other、other+safe、other+空 speech、普通方向、未知方向）的测试，验证 `npm test` 通过
- [x] 1.2 在 `src/diff/constants.js` 扩展 `KIND_LABELS` 为三类新键（`speechRisky`: 疑似不当言论、`speechUnclear`: 不确定的言论、`nonBody`: 非正文），在 `src/styles/app.css` 新增 `--pm-speech-risky: #cf1322`、`--pm-speech-unclear: #d4b106`、`--pm-non-body: #8c8c8c` 三个变量，验证 `npm run build` 成功且旧的三类标签文案不变

## 2. 列表结果列的新类别计数

- [x] 2.1 改造 `src/diff/records.js` 的 `summarizeChanges`：使用 `classifyRecord`，跳过 `nonBody` 且不将其计入 `total`，新增 `speechRisky` / `speechUnclear` 计数，未知方向仍只计入 `total`；同步更新 `src/diff/records.test.js` 中汇总断言，验证 `npm test` 通过
- [x] 2.2 调整 `changeSummary` 的 `parts` 顺序为 `added, removed, replaced, speechRisky, speechUnclear`，并补充「新类别计数」「全部为 nonBody 时落到一致」「未知方向仍显示 N 处」的测试，验证 `npm test` 通过
- [x] 2.3 在 `src/views/MatchResultList.vue` 增加 `.summary-speechRisky`（红）与 `.summary-speechUnclear`（黄）样式，放宽 `.summary` 为可换行，并把结果列宽调到 240、表格 `scroll.x` 调到 1420，验证列表页含新类别计数时结果列不溢出、文字颜色与常量一致

## 3. 详情记录改标、配色与原因展示

- [x] 3.1 修改 `src/diff/records.js` 的 `buildRecordViews`：`kind` 改为 `classifyRecord(row)`，新增 `speechReason` 字段（`speech_reason` 去首尾空白），并补充测试验证新类别改标、`nonBody` 记录保留、`speechReason` 透传与 `collectSpans` 携带新类别，验证 `npm test` 通过
- [x] 3.2 在 `src/styles/diff.css` 为三类新类别补齐 `.badge`、`.row-tag`、`svg.wires` 与 `mark.hl[data-kinds*=...]` 的配色选择器（红 / 黄 / 灰），放在 `removed` / `replaced` 规则之后，验证详情页高亮、连线、行悬停标签与徽标颜色一致
- [x] 3.3 修改 `src/components/diff/RecordCard.vue`：仅在类别为 `speechRisky` / `speechUnclear` 且 `speechReason` 非空时展示原因小字（灰色、不撑破卡片），验证详情页两类记录卡片显示原因、`nonBody` 与普通记录不显示

## 4. 集成验证

- [x] 4.1 运行 `npm test` 确认全部单元测试通过，无旧断言失败
- [x] 4.2 运行 `npm run build` 确认构建成功
- [x] 4.3 使用 `scripts/preview-stub.mjs` 的数据联调列表与详情页：核对新类别计数、红/黄配色区分度、非正文记录在列表不计数且在详情为灰色「非正文」、谨慎/无法判断记录卡片显示 `speech_reason`
