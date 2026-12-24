# Design

## Context

See `proposal.md` for motivation. 后端列表条目与详情预览的 `records` 已同构下发 `non_body_type`、`speech`、`speech_reason`，即 `crud._record_item()` 的字段；前端当前只在 `records.js` 读取 `change_kind` 作为类别，`RecordCard` / `DiffRow` / `wires.js` / `diff.css` 都以 `added`、`removed`、`replaced` 三个键驱动文案与配色。

后端判定范围是嵌套的：`non_body_type` 只判头尾单侧新增的 `added` 记录（`other` / `body` / null），`speech` 只判 `non_body_type == other` 的记录（`safe` / `risky` / `unclear` / null）。因此分类必须让 `speech` 优先于 `non_body_type`，否则 `risky` / `unclear` 会被「非正文」吞掉。

## Goals / Non-Goals

**Goals:**

- 列表结果列与详情记录列表共用同一个纯函数派生类别，避免两处口径分叉。
- 详情保留全部记录，仅替换记录类别与主题色，不改动高亮注入、行对齐、连线与定位算法。
- 新增三类主题色在卡片徽标、行悬停标签、高亮、连线与列表计数上保持一致。

**Non-Goals:**

- 不修改后端接口、字段、枚举或 `scope=warn` 的服务端定义。
- 不改变列表请求参数、分页、筛选、地址状态与空态逻辑。
- 不改变记录摘要切分、坐标换算、注入边界加固与行规划逻辑。

## Decisions

### D1: 在 `src/diff/records.js` 提供单一 `classifyRecord(row)` 分类函数

优先级固定为：

```
speech === 'risky'   -> 'speechRisky'
speech === 'unclear' -> 'speechUnclear'
non_body_type === 'other' -> 'nonBody'
其余 -> String(row.change_kind || '')
```

未知 `change_kind` 原样返回，保留现有「未知方向如实标注 / 退为 N 处」的行为。列表汇总与详情记录视图都调用该函数，列表只在计数阶段跳过 `nonBody`，详情保留 `nonBody` 并照常参与高亮与卡片渲染。备选方案是列表与详情各写一遍判断，被否决，因为两处规则已经明确要求同一口径。

### D2: 列表计数类别扩展、`nonBody` 从总数中剔除

`summarizeChanges(records)` 改为遍历 `classifyRecord` 结果：`nonBody` 直接跳过（既不计数也不计入 `total`）；其余已知类别计数，未知类别计入 `total` 但不进任何已知计数，从而保留「出现未知方向时显示 N 处」的回退。`changeSummary` 的 `parts` 顺序固定为 `added, removed, replaced, speechRisky, speechUnclear`，新类别排在原三类之后。

当一条结论的差异记录全部为 `nonBody` 时 `total` 为 0，`changeSummary` 按既有顺序继续落入匹配态 / 核查状态判断；匹配成功且已完成时自然显示「一致」，无需额外分支。

### D3: 类别键即 CSS 类名，新增三个主题色变量

在 `styles/app.css` 新增：

```
--pm-speech-risky: #cf1322;   /* 深红，区别于删除 #ff4d4f */
--pm-speech-unclear: #d4b106; /* 暗黄，区别于修改 #faad14 */
--pm-non-body: #8c8c8c;       /* 灰 */
```

`KIND_LABELS` 扩展为涵盖 `speechRisky`「疑似不当言论」、`speechUnclear`「不确定的言论」、`nonBody`「非正文」；`diff.css` 为 `.badge`、`.row-tag`、`svg.wires`、`mark.hl[data-kinds*=...]` 补齐三类选择器，沿用现有 `data-kinds` 子串匹配机制。列表页 `MatchResultList.vue` 的 `.summary-${kind}` 增加 `speechRisky`（红）与 `speechUnclear`（黄）两条样式。

### D4: 详情记录视图携带 `kind` 与 `speechReason`

`buildRecordViews` 的视图对象把 `kind` 改为 `classifyRecord(row)`，并新增 `speechReason = String(row.speech_reason || '').trim()`。`RecordCard.vue` 仅在 `kind` 为 `speechRisky` / `speechUnclear` 且 `speechReason` 非空时于卡片内展示一行灰色小字原因。`DiffWorkspace.vue` 的 `kindByRid`、`rowTags.js` 与 `wires.js` 已经读取 `record.kind`，无需改动结构，自动获得新类别文案与配色。

### D5: 结果列允许换行并适度加宽

新增两类文案较长，`.summary` 现有 `white-space: nowrap` 会溢出 180px 的结果列。改为允许 `flex-wrap: wrap` 并设置行间距，同时把结果列宽从 180 调到 240、表格 `scroll.x` 从 1360 调到 1420，保持既有列顺序与单行时间列不被挤压。

### D6: 测试覆盖分类与计数

在 `src/diff/records.test.js` 增加：`classifyRecord` 优先级（risky 覆盖 other、unclear、other+safe、other+空 speech、普通方向、未知方向）；`summarizeChanges` 排除 `nonBody`、新类别计数；`changeSummary` 的新计数 parts 顺序、全 `nonBody` 落「一致」、未知方向仍显示「N 处」；`buildRecordViews` 的 `kind` 改标与 `speechReason` 透传；`collectSpans` 携带新类别。

## Risks / Trade-offs

- [行悬停标签与卡片同时出现新文案，某些行标签较宽] → `.row-tags` 已支持 `flex-wrap` 与 `max-width`，长标签仅在悬停时出现，不参与布局。
- [结果列变宽可能引起横向滚动] → 同步调整 `scroll.x`，内容区本就支持横向滚动。
- [`data-kinds` 多类别叠加时颜色优先级] → 新类别选择器写在 `removed` / `replaced` 规则之后，级联顺序保证后声明者生效。
- [现有测试断言旧的 `summarizeChanges` 返回结构] → 返回对象新增 `speechRisky` / `speechUnclear` 两个键，`total` 口径改为排除 `nonBody`，同步更新旧断言并补齐新场景测试。
