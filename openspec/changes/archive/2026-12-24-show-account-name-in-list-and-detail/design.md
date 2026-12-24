# Design

## Context

See `proposal.md` for motivation.

- 前端列表页 `src/views/MatchResultList.vue` 用 `columns` 定义列顺序，`bodyCell` 按 `column.key` 渲染；当前首列为 `ordinal`（编号，宽 72），表格 `scroll.x` 为 1420。
- 详情页 `MatchResultDetail.vue` 顶部页头 `.detail-head` 依次放「← 返回列表」按钮与 `.detail-meta`（坐标版本），其下子组件 `DiffWorkspace.vue` 接收 `article`；对照区表头 `.compare-head` 为 `1fr gutter 1fr` 三列网格，右侧单元格依次是 `.head-side`（发布稿件）、`.head-title`（发布稿件标题）、`.head-meta`（字符数与差异处数），`.compare-head` 为 sticky。
- 后端（配对仓库 `E:\dev\example-langchain\publish-compliance-monitor`）：列表项顶层已返回 `biz_scope`（取自该条结论所属运行的 `diff_run.biz_scope`，无运行归属或未设置时为 `null`，见 commit `a421f91`）；详情 `get_match_result_detail` 返回的预览对象为五键结构，顶层与 `article` 均未包含公众号名，`PreviewArticle` 也无该字段。
- 现有列表页筛选下拉叫「账号」，对应请求参数 `biz_scope`（按运行记录的业务范围等值过滤），与列表项返回的顶层 `biz_scope` 同字段名；后者是每行结论所属运行落库的快照值。
- 测试为 `node --test` 的纯函数测试，没有 SFC 渲染测试；形态验收靠 `scripts/preview-stub.mjs` 起假后端 + fixtures。

## Goals / Non-Goals

**Goals:**

- 列表在「编号」之后新增独立「公众号名」列，详情在顶部页头展示公众号名，两处共用同一数据源。
- 明确前后端字段契约，使后端先上线或后上线时前端都不报错，缺失时统一降级为 `—`。
- 同步更新 stub、fixtures 与 README，使形态验收与文档和真实页面一致。

**Non-Goals:**

- 不把列表页运行维度筛选（「账号」/`biz_scope`）改名为「公众号」，也不改变其筛选语义。
- 不改动结果列判定、分页、过滤、排序、详情高亮/连线/降级逻辑。
- 不新增公众号筛选或按公众号检索。
- 不在本次变更里实现后端代码（后端需在自己的仓库按其 openspec 流程开对应 change）。

## Decisions

### D1: 公众号名取接口顶层的 `biz_scope`

产品确认接口返回的公众号名字段为 `biz_scope`：列表项顶层已由后端返回（该条结论所属运行落库的 1 级业务名称快照，无归属或未设置时为 `null`），直接读取即可，无需后端再改列表接口；详情接口也在预览对象顶层补同名 `biz_scope`，与列表项保持同字段名、同层级。

备选一：取文章快照 `article_public_wx.nickname`。否决原因：产品确认返回字段为 `biz_scope`，且列表后端已按此字段下发（commit `a421f91`），改用 nickname 还需后端额外投影。

备选二：前端从页头账号下拉或 URL 反查。否决原因：会把展示绑定到筛选状态，直接进详情或筛选值不同时就会错。

### D2: 字段契约：列表项顶层 `biz_scope`，详情预览顶层 `biz_scope`

- 列表项顶层已有 `biz_scope: str | null`（`MatchResultListItem`），展示直接取 `record.biz_scope`，不做任何兼容别名。
- 详情预览在顶层增加 `biz_scope: str | null`（`MatchResultPreview`），与列表项同名同层；`article` 对象保持原样不加字段。前端读取 `payload.biz_scope` 并作为 `bizScope` prop 传给 `DiffWorkspace.vue`。
- 两侧均为可空：旧数据（无运行归属或运行未设置）返回 `null`，前端一律按「`null`、缺字段或空白串显示 `—`」处理。
- 后端改动点（供后端 change 参考）：`schemas.py` 的 `MatchResultPreview` 加 `biz_scope: str | None = None`；`crud.py` 的 `get_match_result_detail` 按 `match.run_id` 取 `diff_run.biz_scope`（无归属或未设置时为 `None`），写入返回字典顶层 `"biz_scope"`。列表项顶层 `biz_scope` 已在 commit `a421f91` 实现，无需再改。

备选：详情放进 `article.biz_scope`。否决原因：`biz_scope` 语义上是结论所属运行的快照值，与列表项顶层同名字段对齐更一致，且保持 `article` 只描述稿件本身。

### D3: 列表新增独立列放在编号之后，而不是塞进编号单元格

列定义在 `ordinal` 与 `input` 之间插入 `{ title: '公众号名', key: 'account', width: 150, ellipsis: true }`，表格 `scroll.x` 由 1420 增至 1580。单元格在 `bodyCell` 里渲染：`accountName(record)` 取 `record.biz_scope` 去空白，有值时 `<span class="account" :title="name">{{ name }}</span>`，否则 `<span class="placeholder">—</span>`，复用既有 `.placeholder` 灰字样式。列宽固定并单行截断，避免长公众号名把稿件名列挤压到不可读。

备选：在现有编号列（宽 72）里上下两行显示编号 + 公众号名。否决原因：72px 放不下名称且会改行高，编号只是本页序号，不合适承载身份信息；使用者已明确「放编号后面」。

### D4: 详情公众号名放在顶部页头，不放到发布稿件侧

在 `MatchResultDetail.vue` 的顶部 `.detail-head` 中，于「← 返回列表」按钮之后、坐标版本之前新增一个 `.detail-meta.detail-account` span，内容为 `公众号：{{ view.bizScope || '—' }}`，名称过长单行省略并给 `title`；`view` 在桥接时对顶层 `data.biz_scope` 做 `String(... ?? '').trim()` 归一化。该元素仅在 `view` 就绪后渲染（`v-if="view"`），避免加载中闪现占位。页头不在正文滚动容器内，天然固定不随正文滚动，也不会影响对照区的表头结构与列对齐；`DiffWorkspace.vue` 与 `diff.css` 不再承载公众号名。

备选一：放在对照区右侧「发布稿件」表头内（前一版实现）。否决原因：处于发布稿件列会被读成发布稿件的属性，而 `biz_scope` 是结论维度的快照值；同时它随对照区表头滚动，放到顶部页头更显眼且不扰动对照区。

备选二：放在 `.head-side` 行内与「发布稿件」标签同行。否决原因：会挤压标签与名称的宽度分配，且仍位于发布稿件侧。

## Risks / Trade-offs

- [详情后端未补 `biz_scope` 前列表与详情页头显示 `—`] → 列表已由后端返回 `biz_scope` 可直接验收；详情前端对 `null`/缺字段/空白串均降级为 `—`，不报错；联调时先确认详情接口已在顶层返回该字段。
- [长公众号名撑坏列或页头] → 列表固定列宽 150 + ellipsis + 原生 `title` 提示；详情页头 `.detail-account` 设 `min-width: 0` + 单行 `text-overflow: ellipsis` + `title`，flex 下可收缩不挤出返回按钮与坐标版本。
- [表格横向滚动宽度增大导致窄屏需多滚一段] → `scroll.x` 只增加新列宽 160，既有列宽不变，滚动行为不变。
- [给 fixtures 顶层增加 `biz_scope` 可能影响基于 fixture 的断言] → 实施时同步跑 `pnpm test`，如断言对键集合敏感则按新契约调整。
