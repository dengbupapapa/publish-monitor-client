# Tasks

## 1. 判定函数与单测

- [x] 1.1 在 `src/diff/records.js` 新增并导出纯函数 `isPostBeforeReview(record)`：用 `new Date()` 解析 `record?.input?.source_post_time` 与 `record?.reference?.source_complete_time`，两侧有效且发布严格早于审核完成时返回 `true`，相等、晚于、任一侧为空或解析为 `NaN`、`reference` 为 `null` 均返回 `false`；不读取 `matched`、`status`、`records`。验证：`pnpm test` 通过且函数无 Vue/浏览器依赖。
- [x] 1.2 在 `src/diff/records.test.js` 补充用例覆盖：早于返回 `true`；相等与晚于返回 `false`；`reference` 为 `null` 返回 `false`；任一侧缺失或非法字符串返回 `false`；同一行在不同 `matched`/`status` 下判定结果不变。验证：`pnpm test` 全部通过。

## 2. 列表页标记渲染与文档

- [x] 2.1 在 `src/views/MatchResultList.vue` 导入 `isPostBeforeReview`，把 `source_post_time` 单元格改为纵向容器：第一行保持 `formatTime(record.input?.source_post_time)` 的 `.time` 文本（加 `white-space: nowrap`），命中时在下方渲染 `<a-tag color="gold">早于审核完成时间</a-tag>`，并处理 tag 外边距使其在 170px 列内不溢出；保持列定义 `width: 170` 与表格 `scroll.x` 为 `1360` 不变。验证：`pnpm build` 通过，列宽与滚动宽度定义未被改动。
- [x] 2.2 更新 `README.md` 列表页说明：注明发布时间早于审核完成时间时，发布时间列会在时间下方追加淡黄色「早于审核完成时间」标记，缺失或相等时不显示。验证：文档描述与页面实际行为一致。

## 3. 本地预览与集成验收

- [x] 3.1 在 `scripts/preview-stub.mjs` 的样本行补上 `source_post_time` 与 `source_complete_time`，让循环样本同时覆盖「早于」「晚于或相等」以及 `reference` 缺失（`null`）三类行。验证：运行 `node scripts/preview-stub.mjs` 后列表能同时出现带标记与不带标记的行。
- [x] 3.2 集成验收：`pnpm test` 与 `pnpm build` 通过；浏览器中带标记行的 tag 位于时间下方且不溢出单元格，列宽与表格横向滚动宽度不变，审核完成时间列不出现该 tag，未命中行版式与既有表现一致，结果列判定、过滤与总数不因标记变化。验证：以上现象逐项确认。
