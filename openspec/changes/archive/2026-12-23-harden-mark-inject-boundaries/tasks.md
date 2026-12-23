# Tasks

## 1. 注入安全判据边界加固

- [x] 1.1 在 `src/diff/inject.js` 的 `unsafeReason` 中增加「区间起点/终点为换行」与「边界落在仅含空格/制表符的空行」拒绝规则，并在 `src/diff/inject.test.js` 补充 `一\n\n二` 起点在第二个换行、终点包含第一个换行及空白行用例；运行 `npm test` 通过。
- [x] 1.2 在 `unsafeReason` 的链接目标判断中额外拒绝 `start === targetEnd` 与 `end === targetStart` 两种贴边情况，同时保持整条链接被包住时仍放行；在 `src/diff/inject.test.js` 补充从右括号起、在 `](` 后结束的用例；运行 `npm test` 通过。
- [x] 1.3 更新 `src/diff/constants.js` 顶部与判据区注释，说明五条基础判据源自后端 `unsafe_reason`、前端为配合渲染块数自检追加了本地边界加固；核对注释与实现一致。

## 2. 块内容区约束与稳定注入计划

- [x] 2.1 在 `src/diff/inject.js` 增加基于 `lexBlocks` 顶层块区间的「内容区」过滤（去掉每块尾部空白/换行）并实现 `planStableInjections(body, spans, blockSpans)`，丢弃不完整落在单个内容区内的注入块；在 `src/diff/inject.test.js` 补充混合安全区间与跨块边界区间的用例，验证仅安全区间保留且 `lexBlocks(injectMarks(...)).length === blockSpans.length`；运行 `npm test` 通过。
- [x] 2.2 在 `planStableInjections` 中实现注入后块数校验与贪心剔除自愈：先验证整批注入的 `lexBlocks(injectMarks(body, candidates)).length`，不一致时逐块重试仅保留不改变块数的块；在 `src/diff/inject.test.js` 用会改变块数的可注入区间（如原始 HTML 块 `<div>\ntext\n</div>\n\npara` 的 `[0,5)`）与一个安全区间组合，验证肇事块被剔除、安全块仍保留；运行 `npm test` 通过。

## 3. Render 接入与回归验证

- [x] 3.1 修改 `src/diff/render.js`：先计算 `lexSpans = lexBlocks(source)`，改用 `planStableInjections` 生成注入块后再 `injectMarks` 渲染，保留现有 DOM 顶层块数校验及 `blocksOk = false` 降级分支；运行 `npm test` 与 `npm run build` 通过。
- [x] 3.2 用结果 4 同构的最小复现数据（`input` 正文含 `...\n\n往期推荐...` 等三处从空行第二个换行开始的差异区间，另含一条普通段内区间）验证：注入后两侧顶层块数与原文一致、`planLayout` 不再返回「渲染结构与解析结果对不上」、边界区间不产生高亮而普通区间仍有高亮；运行 `npm test` 通过并记录验证结果。

## 验证记录

- `npm test`：128 项全部通过。
- `npm run build`：构建通过。
- 结果 4 同构用例：3 个从空行第二个换行开始的边界区间被跳过，普通段内区间保留高亮，注入后顶层块数与原文一致，`planLayout` 的 `reason` 为空且行数等于块数。
