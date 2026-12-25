# Design

## Context

见 `proposal.md` 的 Why。现状与约束：

- `src/views/MatchResultList.vue` 的 `<header class="page-head">` 只含单个 `<div class="filters">` 子元素，用 `justify-content: flex-end` 贴右；`.filters` 为 `display: flex; align-items: center; gap: 16px; flex-wrap: wrap`，内部依次是 `a-select.dimension-filter`（任务类型，宽 180）、`a-select.dimension-filter`（账号，宽 180）、`a-input-search.keyword-filter`（宽 240）、`a-checkbox.scope-filter`。三者现有 `aria-label` 分别为「任务类型」「账号」「关键词检索」。
- `src/views/ScheduledTaskList.vue` 的 `.page-head` 是 `justify-content: space-between`，左侧 `.filters`（`gap: 12px`）内只有 `a-select.type-filter`（宽 200，`aria-label="按任务类型筛选"`），右侧是刷新与新建任务按钮。
- 次要文字颜色变量为 `src/styles/app.css` 中的 `--pm-muted: rgba(0, 0, 0, 0.45)`，全局字号 13px。两页均无对应组件测试，也没有脚本或测试依赖筛选区 DOM 结构。

## Goals / Non-Goals

**Goals:**

- 两页筛选控件前各加一个内联可见标题，标题不改变控件宽度、顺序、间距、换行与交互。
- 标题为纯展示元素，无状态、无请求副作用；可访问名称与可见标题文本保持一致。
- 改动收敛到两个页面的模板与 scoped 样式。

**Non-Goals:**

- 不引入表单组件（`a-form` / `a-form-item`）承载筛选区。
- 不改变搜索框占位文案、勾选项文案、空态文案与任何请求/地址行为。
- 不调整页头对齐策略（`flex-end` / `space-between` 均保持原样），不新增窄屏断点样式。

## Decisions

**1. 每个控件外包一层 `div.filter-field`，标题为前置 `span.filter-label`**

```
<div class="filters">
  <div class="filter-field">
    <span class="filter-label">任务类型</span>
    <a-select class="dimension-filter" ... />
  </div>
  ...
</div>
```

- `.filter-field { display: inline-flex; align-items: center; gap: 8px; }`，`.filter-label { color: var(--pm-muted); font-size: 13px; white-space: nowrap; }`。
- 保留 `.filters` 既有 `gap`（16px / 12px）与控件本身的宽度类，标题间距（8px）与字段间距（16px/12px）视觉分层。
- 实施中发现 `.filters` 原有 `flex-shrink: 0` 且无宽度上限，加标题后总宽超过窄视口时不会触发 `flex-wrap`，而是整块向左溢出被页头裁切；因此给对比列表页的 `.filters` 补 `max-width: 100%`，使它在浅视口下先限宽再按 `filter-field` 成组换行。
- 备选：把标题直接平铺为 `.filters` 的子元素、不拆分组。被否决：标题会与下一个控件获得同样的 `gap`，标签与所属控件失去视觉绑定；且窄屏换行时标题可能与控件被拆到不同行。
- 备选：改用 `a-form layout="inline"` + `a-form-item label`。被否决：会引入 antd 表单的 margin/字体规则，需要覆盖样式才能维持现有宽度与间距，波及面大。

**2. 标题用 `span` + 既有 `aria-label` 对齐，不用 `<label for>`**

- 用 `span.filter-label` 仅作视觉标题，控件继续使用 `aria-label` 提供可访问名称；把 `MatchResultList.vue` 中账号下拉的 `aria-label` 由「账号」改为「公众号名」、搜索框由「关键词检索」改为「搜索」，使其包含可见标题文本（满足 label-in-name）；定时任务页保留「按任务类型筛选」（已包含「任务类型」）。
- 备选：`<label for="...">` 配合给 antd 控件加 `id`。被否决：`a-input-search` / `a-select` 的 `id` 落点由组件内部透传决定，是否落在真实输入元素上不稳定，容易出现点击标题不聚焦或重复朗读；现有代码已用 `aria-label` 约定，改动最小。

**3. 定时任务页标题与下拉作为同一个 `.filter-field`，`.page-head` 的 `space-between` 不动**

- 标题并入左侧 `.filters` 后，右侧按钮组位置不变；下拉宽度仍由 `.type-filter { width: 200px }` 控制。

## Risks / Trade-offs

- [对比列表页过滤区总宽从约 850px 增到约 1000px，窄视口下更早换行] → `.filters` 已有 `flex-wrap: wrap` 但 `flex-shrink: 0` 使其不生效，已补 `max-width: 100%` 使其按字段成组换行、无横向溢出；`page-head` 的 `flex-end` 仍保留，换行后的行在容器内左对齐、整体靠右。
- [`span` 标题与控件没有 DOM 级 label 关联，读屏依赖 `aria-label`] → 两页所有控件都显式保留或对齐了 `aria-label`，且文案与可见标题一致。
- [遗漏页面标题约束，误把标题当成页头标题] → 规格已把可见标题限定为过滤控件的一部分，实现中标题字号 13px + 灰色次要文字，与页面标题样式无关。
