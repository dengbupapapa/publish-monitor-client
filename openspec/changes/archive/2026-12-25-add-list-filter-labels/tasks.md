# Tasks

## 1. 对比列表页筛选标题

- [x] 1.1 在 `src/views/MatchResultList.vue` 的 `.filters` 中，用 `div.filter-field` 分别包裹任务类型下拉、账号下拉与关键词搜索框，并在每个控件前加 `span.filter-label`，文案依次为「任务类型」「公众号名」「搜索」；勾选项不另加标题，搜索框保留 `placeholder="按稿件名检索"`；验证模板中仅这三处新增标题，控件顺序与绑定事件不变
- [x] 1.2 将 `MatchResultList.vue` 中账号下拉的 `aria-label` 由「账号」改为「公众号名」、搜索框的 `aria-label` 由「关键词检索」改为「搜索」，任务类型下拉保持「任务类型」；验证三者的可访问名称与可见标题一致
- [x] 1.3 在 `MatchResultList.vue` 的 scoped 样式新增 `.filter-field`（`inline-flex`、`align-items: center`、`gap: 8px`）与 `.filter-label`（`color: var(--pm-muted)`、`font-size: 13px`、`white-space: nowrap`），保持 `.page-head` 的 `flex-end`、`.filters` 的 `gap: 16px`/`flex-wrap` 与各控件宽度类不变；通过浏览器预览验证宽屏下过滤区仍右对齐、控件宽度与间距不变，窄屏下字段整体换行且标题不与控件分离

## 2. 定时任务列表页筛选标题

- [x] 2.1 在 `src/views/ScheduledTaskList.vue` 的 `.filters` 中，用 `div.filter-field` 包裹任务类型下拉并在其前加 `span.filter-label`「任务类型」，保持 `aria-label="按任务类型筛选"` 与 `.type-filter` 宽度 200 不变；验证右侧刷新与新建任务按钮位置不变
- [x] 2.2 在 `ScheduledTaskList.vue` 的 scoped 样式新增 `.filter-field` 与 `.filter-label`（同 1.3 取值），保持 `.page-head` 的 `space-between` 与 `.filters` 的 `gap: 12px` 不变；通过浏览器预览验证标题为灰色小字、不带冒号且与下拉垂直居中

## 3. 回归与集成验证

- [x] 3.1 运行 `pnpm test` 验证既有单元测试全部通过（本次不新增/修改测试，模板无测试覆盖）
- [x] 3.2 运行 `pnpm build` 验证生产构建成功无模板或样式告警
- [x] 3.3 在浏览器中依次打开对比列表页与定时任务列表页：确认任务类型、公众号名、搜索三处标题在对比列表页正确显示且勾选项无多余标题，定时任务列表页「任务类型」标题正确显示；切换任务类型/账号、输入关键词、勾选关注集后地址参数、列表结果与级联行为与改动前一致，页头未出现页面标题或整页说明
