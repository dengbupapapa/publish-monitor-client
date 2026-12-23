# Design

## Context

动机见 `proposal.md`，行为要求见 `specs/match-result-detail/spec.md`。当前状态：

- 后端契约以 Unicode 码点给出 `ranges` 与 `alignment` 坐标（`coordinate_version=2`，其 1→2 只调整了派生数据形状，计数单位未变）。
- 前端 `src/diff/` 是纯函数链：`buildRecordViews` 切摘要 → `collectSpans` → `renderSide`（`unsafeReason` / `planStableInjections` / `injectMarks`）→ `planLayout`（按 `alignment` 规划行）。整条链以 JS 字符串下标（UTF-16 码元）工作，与 `marked` 的 offset、`String.prototype.slice` 天然一致。
- `MatchResultDetail.vue` 的 `view` computed 是唯一的桥接点：原始载荷在这里拆成三个下游调用的入参。
- 前端不消费 `objects` 表；`DiffWorkspace.vue` 的 `sideMeta` 用 `body.length` 显示字符数。

## Goals / Non-Goals

**Goals:**

- 在桥接层把码点坐标一次性换算成 UTF-16 偏移，下游 `diff/*.js` 一行不改、继续只认 JS 字符串下标。
- 换算模块是可单测的纯函数，无增补字符时为恒等映射。
- 表头字符数与差异坐标同口径。

**Non-Goals:**

- 不改变后端坐标契约，不改 Python 离线查看器。
- 不处理被安全判据/块数自检丢弃区间的诊断提示（另开变更）。
- 不换算前端目前不消费的 `objects` 表坐标。

## Decisions

### D1：换算放在 `MatchResultDetail.vue` 桥接层，一次完成

新增纯函数模块 `src/diff/coords.js`，导出「码点→UTF-16 偏移映射」与「载荷换算」两个能力；在 `view` computed 里、调用 `buildRecordViews` / `collectSpans` / `renderSide` / `planLayout` 之前，把 `ranges` 与 `alignment` 换成渲染偏移后再喂给下游。

- 换算覆盖 `ranges.start/end`，以及 `alignment` 的 `ref_start` / `ref_end` / `ref_position` / `inp_start` / `inp_end` / `inp_position`（空值保持 `null`，仅换算数值）。
- 换算产出新数组与新对象，不修改原载荷（`view` 重算时同一 `payload` 可复用）。

备选方案：
- 每个下游函数各自换算：换算点至少四五处，`sliceSummary`、`unsafeReason`、`injectMarks`、`planLayout` 容易漏，且每处都要多带正文参数，弃。
- 后端改发 UTF-16 并递增坐标版本：破坏已声明契约，还要同步 Python 离线查看器与后端测试，弃。

### D2：映射表一次线性扫描，偏移查询常数时间

按侧正文逐码点扫描，记录每个码点起点对应的 UTF-16 下标，得到长度 `码点数 + 1` 的数组；换算时以码点偏移直接查表。正文规模为千字级，构造代价可忽略；换算出的偏移必然落在码点边界上，不会切进代理对的中间。

- 越界或负值偏移：钳制到正文字符串的 UTF-16 长度区间内（与既有 `unsafeReason` 的越界判定互补，不改变其语义）。

备选方案：每处用 `[...body].slice(0, offset).join('').length` 现算，单次换算 O(n)，多处调用放大成 O(n·m)，且难以复用同一张表，弃。

### D3：不按 `coordinate_version` 分支

契约自始以码点为计数单位，版本号 1→2 只调整了派生数据形状；且正文无增补字符时换算恒等，无条件换算不改变任何存量数据的呈现。若未来后端改单位，需在契约变更时同步本模块，spec 已把「换算不依赖版本号分支」写成要求。

### D4：表头字符数改由同一模块提供计数函数

`coords.js` 同时导出按码点计数正文长度的纯函数，`DiffWorkspace.vue` 的 `sideMeta` 改用它，替代 `body.length`。

## Risks / Trade-offs

- [后端未来抬高 `coordinate_version` 并改变坐标单位] → 换算集中在 `src/diff/coords.js` 单点，契约变更时只改这一处并补用例；spec 已声明当前口径。
- [`objects` 表坐标未换算，将来前端消费时重复此错] → 在换算函数的注释里注明未覆盖 `objects`，届时一并纳入。
- [存量正文含不配对代理项等异常字符] → 扫描按 UTF-16 码元推进，`length === 2` 的码点才占两位，畸形字符串下映射仍与 `slice`/`marked` 对齐，不额外抛错。
- [现有 fixtures 均无增补字符] → 新增带 emoji 的纯函数单测，锁住「emoji 之后区间切片、安全判据放行、对齐映射不降级」三条路径。

## Migration Plan

无数据或接口迁移。纯前端改动，随版本发布即生效；回滚即恢复旧呈现，无持久化状态需要清理。
