# Tasks

## 1. 码点偏移换算模块

- [x] 1.1 新建 `src/diff/coords.js`：按 Unicode 码点扫描正文建「码点偏移 → UTF-16 偏移」映射表，附带按码点计数的长度函数，越界或负值钳制到正文 UTF-16 长度区间；同目录 `coords.test.js` 覆盖无增补字符恒等、emoji 之后的偏移、emoji 自身起止、越界钳制四类用例，`node --test src/diff/coords.test.js` 通过
- [x] 1.2 在同一模块新增载荷换算函数：换算 `ranges` 的 `start`/`end` 与 `alignment` 的 `ref_start`/`ref_end`/`ref_position`/`inp_start`/`inp_end`/`inp_position`，空值保持原样，返回新数组新对象且不修改入参；单测断言换算结果与入参互不共享引用，`node --test` 通过
- [x] 1.3 在 `coords.test.js` 补带 emoji 正文的链路回归：emoji 之后的文本区间摘要恰为整句、emoji 之后的整段图片区间 `unsafeReason` 返回 `null`、换算后的对齐映射交给 `planLayout` 不降级且块序号与 `lexBlocks` 一致，`node --test` 通过

## 2. 详情页桥接接入

- [x] 2.1 在 `MatchResultDetail.vue` 的 `view` computed 中，于 `buildRecordViews` / `collectSpans` / `renderSide` / `planLayout` 之前用换算函数处理 `ranges` 与 `alignment`，下游调用参数不增不改；打开 7 号结论详情（或等价含 emoji 样例）可见 record 60 卡片显示命中行、点击可滚动到对应行，图片带轮廓高亮，页头不再出现「无可定位」
- [x] 2.2 改 `DiffWorkspace.vue` 的 `sideMeta` 用码点计数函数替换 `body.length`；7 号结论发布稿表头字符数显示为码点数（1404）而非 UTF-16 码元数（1405），且 `node --test` 通过

## 3. 集成校验

- [x] 3.1 运行 `npm test` 全部通过，无新增失败用例
- [x] 3.2 在浏览器打开 `http://localhost:5173/match-results/7?biz_scope=钛师父`（或本地等价样例）核对：不出现「未逐行对齐」降级提示与「无可定位」计数；record 56 的文本高亮完整含句末标点与「·END」；record 60 图片被轮廓标记；两侧表头字符数与正文码点数一致
