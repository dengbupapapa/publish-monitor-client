# Tasks

## 1. 结果列判定与文案

- [x] 1.1 `src/diff/records.js`：`RESULT_TEXT.same.text` 改为「完全一致」，新增 `bodySame: { text: '正文一致', hint: '' }`；`changeSummary` 末尾兜底改为 `resultOf(excludedOnly ? 'bodySame' : 'same')`；同步更新 `changeSummary` 的 JSDoc `tone` 联合类型；验证文件无语法错误且既有分支（计数、疑似审核未完成、未完成比对、待核查、核查中、核查失败）返回值不变
- [x] 1.2 `src/diff/records.test.js`：更新「全部记录均为非正文」用例期望 `tone: 'bodySame'`、`text: '正文一致'`，更新「无记录」用例期望 `tone: 'same'`、`text: '完全一致'`；新增断言覆盖 `non_body_type: 'other'` 且含 `speech: 'risky'` 的记录仍进入计数、不落正文一致；运行 `npm test` 全部通过

## 2. 列表渲染

- [x] 2.1 `src/views/MatchResultList.vue`：结果列灰色纯文本分支的判定条件扩展为同时命中 `same` 与 `bodySame`（复用 `.summary-same`，不新增 CSS、不进 `RESULT_COLORS`）；运行 `npm run build` 通过
- [x] 2.2 验收样本准备：确认存在一条匹配成功、已完成、差异记录全部为「非正文」的列表条目；本地无真实样本时，在 `scripts/preview-stub.mjs` 增加受环境变量开关（缺省关闭）的「全非正文记录」样本，不修改既有 fixtures，并运行 `npm test` 确认 `rows.fixtures.test.js` 等基线不受影响

## 3. 集成验收

- [x] 3.1 `npm test` 与 `npm run build` 全绿；列表页走查：无差异记录条目显示「完全一致」，全非正文记录条目显示「正文一致」且两者同为灰色纯文本，非正文含言论判定的条目显示计数，未匹配条目仍为「疑似审核未完成」，页头勾选项与悬停依据说明、详情页「两侧一致」文案均未变化
- [x] 3.2 规范校验：执行 `openspec validate result-same-labels --strict` 通过；归档提示——先归档 `rename-speech-risky-label` 再合并本变更，避免主规格「可疑言论」措辞被回退
