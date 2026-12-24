# Tasks

## 1. 后端契约（配对仓库 `E:\dev\example-langchain\publish-compliance-monitor`）

- [ ] 1.1 在配对后端仓库 `src/server/schemas.py` 的 `MatchResultPreview` 增加 `biz_scope: str | None = None`，在 `src/server/crud.py` 的 `get_match_result_detail` 按 `match.run_id` 取 `diff_run.biz_scope`（无运行归属或未设置时为 `None`）并写入返回字典顶层 `"biz_scope"`；验证：`GET /match-results/{id}/preview` 顶层返回 `biz_scope`，后端现有测试通过。列表项顶层 `biz_scope` 已由后端 commit `a421f91` 返回，无需再改。

## 2. 对比列表新增公众号名列

- [x] 2.1 在 `src/views/MatchResultList.vue` 的 `columns` 中于 `ordinal` 与 `input` 之间插入 `{ title: '公众号名', key: 'account', width: 150, ellipsis: true }`，表格 `scroll.x` 调整到 `1580`；验证：`pnpm build` 通过，页面表头列顺序为「编号、公众号名、发布稿件名、发布时间、审核完成稿件名、审核完成时间、结果、状态、创建时间、详情」。
- [x] 2.2 在 `MatchResultList.vue` 的 `bodyCell` 中渲染公众号名：取 `record.biz_scope` 去空白后非空时单行展示并带 `title` 完整名称，缺失/`null`/空白时用 `.placeholder` 灰字显示 `—`；验证：`pnpm build` 通过，字段为 `null` 或缺失时页面不报错、该列显示 `—`，不影响其它列与请求参数。
- [x] 2.3 更新 `scripts/preview-stub.mjs`：列表行顶层增加 `biz_scope`（取各 fixture 顶层值），循环覆盖有值、空串与超长名称三种样例；验证：启动 stub 后 `GET /match-results` 每行都含顶层 `biz_scope`，三种样例都能在页面核对。
- [x] 2.4 更新 `README.md` 的列表列顺序与顶层 `biz_scope` 说明；验证：文档描述的列顺序与页面实际表头一致，并注明公众号名取列表项顶层 `biz_scope`、按每行返回值展示。

## 3. 对比详情顶部展示公众号名

- [x] 3.1 在 `src/views/MatchResultDetail.vue` 的顶部页头 `.detail-head` 中新增 `.detail-account` 展示 `公众号：` 加详情响应顶层 `biz_scope`（`null`/缺失/空白显示 `—`），名称带 `title` 完整文本；`view` 中对 `data.biz_scope` 做 trim 归一化；不在 `DiffWorkspace.vue` 与左右稿件表头放置公众号名；验证：`pnpm build` 通过，详情返回字段时顶部显示公众号名，未返回时显示 `公众号：—`。
- [x] 3.2 在 `MatchResultDetail.vue` 的样式中增加 `.detail-account`（小字号、单行、`text-overflow: ellipsis`、`min-width: 0`），并回退之前加在 `src/components/diff/DiffWorkspace.vue` 与 `src/styles/diff.css` 的表头公众号名代码；验证：长公众号名不换行、不撑宽页头、不挤出返回列表与坐标版本，对照区表头与正文列仍对齐。
- [x] 3.3 给 `src/diff/fixtures/*.json` 顶层补充 `biz_scope`（至少一个样例给出名称，并保留空值样例核对占位），`scripts/preview-stub.mjs` 的详情响应原样透出该字段；验证：`pnpm test` 全部通过，fixture 相关断言不因新增键失败。
- [x] 3.4 更新 `README.md` 详情页说明（把「详情页只显示编号与坐标版本」改为说明顶部页头展示公众号名（详情响应顶层 `biz_scope`）及缺失时的占位）；验证：文档与详情页实际呈现一致。

## 4. 集成验证

- [x] 4.1 运行 `pnpm test` 与 `pnpm build`，确认全部通过。
- [x] 4.2 用 `scripts/preview-stub.mjs` 起假后端并在浏览器核对列表页：列顺序含公众号名且在编号之后、三种样例（有值/空/超长）分别正常展示、占位为 `—`、结果列与分行不受影响。
- [x] 4.3 在浏览器核对详情页：顶部页头展示公众号名、缺失样例显示 `公众号：—`、左右稿件表头不变、逐行对齐与高亮连线及滚动行为与改动前一致。
