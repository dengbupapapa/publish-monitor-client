# Design

## Context

见 `proposal.md` 的 Why。对比列表（`src/views/MatchResultList.vue`）使用 Ant Design Vue 的 `a-table`，列定义在 `columns`，单元格内容由 `#bodyCell` 插槽按 `column.key` 渲染。当前 `:scroll="{ x: 1580 }"` 已存在，定时任务列表（`src/views/ScheduledTaskList.vue`）的操作列已采用 `{ title: '操作', key: 'actions', width: 130, fixed: 'right' }` 的写法可作为参照。

## Goals / Non-Goals

**Goals:**
- 最后一列标题改为「操作」，列宽保持 `88`。
- 操作列在表格横向滚动时固定在右侧可见。
- 发布稿件名与审核完成稿件名两列的稿件名悬停可见完整名称。

**Non-Goals:**
- 不调整任何列宽、`scroll.x` 或表格整体布局。
- 不改变「查看详情」按钮文案、禁用态表现与详情跳转时的 query 传参。
- 不处理定时任务列表或详情页的标题悬停提示。

## Decisions

1. **操作列固定在右侧复用现有配置**：在 `actions` 列上加 `fixed: 'right'`，不引入自定义 sticky 样式，也不调整 `scroll.x`。Ant Design Vue 在存在横向滚动宽度时原生支持右侧固定列，与定时任务列表一致；保留原列宽 `88` 经评估可容纳「查看详情」小号链接按钮（内容宽约 70px，可用约 72px）。
2. **发布稿件名 `title` 取显示用稿件名**：把 `<a>` 上的 `:title` 从 `record.input.business_id` 改为与展示文本一致的完整稿件名（`record.input.title || '（无标题）'`）。原文地址仍由 `href` 承载，悬停提示不再暴露 URL。备选方案是保留 URL 提示另加 tooltip，但会与需求「鼠标移入看到全名」相悖且引入额外组件。
3. **审核完成稿件名 `title` 只加在有稿件名的分支**：在展示 `record.reference.title` 的 `<span>` 上加 `:title="record.reference.title"`；内部稿件缺失的占位分支「未找到审核完成稿件」不绑定 `title`，避免出现同文案的冗余提示。备选方案是给占位分支也加 `title`，但那样提示不提供额外信息。
4. **使用原生 `title` 而非 `a-tooltip`**：与公众号名列「悬停可见完整名称」的既有做法保持同一交互与样式，不增加遮罩层级与渲染成本。

## Risks / Trade-offs

- [页面 `.page` 的 `max-width: 1440px`（内容区上限约 1392px）小于表格 `scroll.x: 1580`，任何视口宽度下表格都存在横向滚动，固定列在 `scrollLeft=0` 时会覆盖尾部溢出列（创建时间）] → 这是固定列的标准表现，且创建时间列原本就位于溢出区；保持列宽、`scroll.x` 与页面最大宽度不动（非目标），横向滚动到最右端时创建时间列即完整可见。规格场景按实际约束描述，不要求宽屏无滚动。
- [固定列与普通列可能错位或遮挡] → Ant Design Vue 原生固定列会预留列宽；实现后在 900x800（滚到最左与最右）与 1700x1000 视口实测表头表体各列左边界差均为 0。
- [原生 `title` 首次悬停有系统延迟] → 与公众号名列现有体验一致，可接受；若后续要求即时气泡再统一替换为 tooltip。
