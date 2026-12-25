# Tasks

## 1. 操作列更名与固定

- [x] 1.1 在 `src/views/MatchResultList.vue` 的 `columns` 中把最后一列由 `{ title: '详情', key: 'actions', width: 88 }` 改为 `{ title: '操作', key: 'actions', width: 88, fixed: 'right' }`；验证：`pnpm build` 通过，表头最后一列显示「操作」，列顺序与列宽不变，`scroll.x` 仍为 `1580`。
- [x] 1.2 同步更新 `README.md` 中列表列顺序说明（第 17 行「详情」改为「操作」），并补一句操作列固定在右侧；验证：文档描述与页面实际一致。

## 2. 稿件名列悬停全名

- [x] 2.1 在 `MatchResultList.vue` 的 `input` 列模板中，把 `<a>` 的 `:title` 从 `record.input.business_id` 改为显示用完整稿件名 `record.input.title || '（无标题）'`，保持 `:href="record.input.business_id"` 与 `target="_blank"` 不变；验证：`pnpm build` 通过，悬停发布稿件名显示稿件全名而非 URL，点击仍打开原文地址。
- [x] 2.2 在 `MatchResultList.vue` 的 `reference` 列模板中，为展示 `record.reference.title` 的 `<span>` 添加 `:title="record.reference.title"`，占位分支「未找到审核完成稿件」不绑定 `title`；验证：`pnpm build` 通过，有内部稿件时悬停显示完整稿件名，缺内部稿件的行不出现全名提示。

## 3. 集成验证

- [x] 3.1 运行 `pnpm test` 与 `pnpm build`，确认全部通过（本变更不涉及 `src/diff` 与 API 逻辑，不应引入失败）。
- [x] 3.2 在浏览器中核对列表页：表头最后一列为「操作」；窄窗口横向滚到最左与最右时操作列始终可见且「查看详情」可点击，滚到最右时创建时间列完整可见、与操作列无重叠；宽屏下操作列仍位于最右且表头表体各列对齐不错位。
- [x] 3.3 在浏览器中核对长稿件名的行：悬停发布稿件名显示完整稿件名（非 URL），悬停审核完成稿件名显示完整稿件名；无标题发布稿件悬停显示「（无标题）」；缺失内部稿件的行审核完成稿件名列显示「未找到审核完成稿件」且悬停不出现全名提示。
