# Tasks

## 1. 对比列表新增时间列

- [x] 1.1 在 `src/views/MatchResultList.vue` 的列定义中按「编号、发布稿件名、发布时间、审核完成稿件名、审核完成时间、结果、状态、创建时间、详情」顺序新增两列，并把表格 `scroll.x` 调整到约 `1360`；验证：`pnpm build` 通过，列标题顺序与设计一致。
- [x] 1.2 在 `MatchResultList.vue` 的 `bodyCell` 中渲染发布时间（`record.input?.source_post_time`）与审核完成时间（`record.reference?.source_complete_time`），统一复用 `formatTime()`；验证：未匹配或无时间的行显示 `—` 且不抛错，时间格式与创建时间列一致。
- [x] 1.3 更新 `README.md` 中列表页说明，补上新增的发布时间、审核完成时间两列及新的列名；验证：文档描述与页面实际列一致。

## 2. 对比列表文案调整

- [x] 2.1 将 `src/diff/records.js` 中 `RESULT_TEXT.suspectedUnreviewed.text` 从「疑似未审」改为「疑似审核未完成」，并同步更新 `src/diff/records.test.js` 的断言；验证：`pnpm test` 全部通过。
- [x] 2.2 将 `MatchResultList.vue` 的列标题「内部稿件名」改为「审核完成稿件名」，勾选项文案改为「仅看疑似审核未完成或有差异」，以及未知匹配态空态提示中的同名旧文案同步替换；验证：`pnpm build` 通过，页面不再出现旧列名与旧勾选文案。
- [x] 2.3 将 `README.md` 中「疑似未审」及相关旧列名表述同步更新为「疑似审核未完成」「审核完成稿件名」；验证：文档与页面文案一致，详情页术语未改动。

## 3. 定时任务表单字段文案调整

- [x] 3.1 将 `src/components/schedule/ScheduledTaskForm.vue` 中 `biz_scope` 字段的标签「账号」改为「公众号」、占位符「请输入账号」改为「请输入公众号」；验证：`pnpm build` 通过，新增与编辑弹窗均显示「公众号」且提交字段仍为 `biz_scope`。
- [x] 3.2 将 `src/api/scheduledTasks.js` 的 `validateForm` 中 `biz_scope` 必填提示改为「请输入公众号」，并同步更新 `src/api/scheduledTasks.test.js` 断言；验证：`pnpm test` 全部通过，空值提交提示为「请输入公众号」。

## 4. 集成验证

- [x] 4.1 运行 `pnpm test` 与 `pnpm build`，确认全部通过且没有遗留旧文案相关失败。
- [x] 4.2 在浏览器中核对列表页：新列顺序正确、缺失内部稿件时审核完成时间为 `—`；结果列显示「疑似审核未完成」；页头勾选项文案更新且布局仍右对齐。
- [x] 4.3 在浏览器中核对定时任务新增与编辑表单：字段标签、占位符与必填错误均使用「公众号」，列表页「账号」列与筛选保持原样。

## 5. 审核完成稿件名列占位文案调整

- [x] 5.1 将 `src/views/MatchResultList.vue` 中审核完成稿件名列在内部稿件缺失时的占位文案由「（无内部稿件）」改为「未找到审核完成稿件」；验证：`pnpm build` 通过，页面不再出现旧占位文案。
- [x] 5.2 在浏览器中核对列表页未匹配行：审核完成稿件名列显示「未找到审核完成稿件」，审核完成时间列仍显示 `—`，旧占位文案不再出现。
