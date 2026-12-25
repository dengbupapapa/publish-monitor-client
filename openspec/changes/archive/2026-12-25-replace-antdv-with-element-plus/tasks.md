# Tasks

## 1. 依赖与接入层

- [x] 1.1 执行 `pnpm remove ant-design-vue unplugin-vue-components` 与 `pnpm add element-plus@^2.10.2`，更新 `package.json` 与 `pnpm-lock.yaml`（验证：`package.json` 的 `dependencies` 含 `element-plus` 且不含 `ant-design-vue`，`devDependencies` 不含 `unplugin-vue-components`；`node -e "import('element-plus').then(m=>console.log(m.version))"` 输出实际安装版本）
- [x] 1.2 `vite.config.js` 移除 `unplugin-vue-components` 引入、`Components({...})` 插件与 `AntDesignVueResolver`，保留 `vue()`、`vueDevTools()`、别名与代理（验证：`vite.config.js` 不再出现 `AntDesignVueResolver`/`Components`，`pnpm build` 能正常解析配置）
- [x] 1.3 `src/main.js` 改为全量引入：引入 `element-plus/dist/index.css`、`zhCn` locale 与 `ElementPlus` 并 `app.use(ElementPlus, { locale: zhCn })`，删除 `ant-design-vue/dist/reset.css`；`src/App.vue` 移除 `a-config-provider` 与 `import { theme }` 及相关注释，保留导航（验证：两文件无 `ant-design-vue`/`a-config-provider`/`theme`，`pnpm build` 通过，页面导航仍渲染「结论列表」「定时任务」）
- [x] 1.4 `src/styles/app.css` 的 `:root` 增加 `--el-color-primary: #4c8ef7`、同规则派生 `--el-color-primary-light-3/5/7/8/9`（与白混合 30/50/70/80/90%）与 `--el-color-primary-dark-2`（与黑混合 20%）、`--el-font-family` 对齐 body 字体；更新「与 antd 亮色 token 对齐」注释；`--pm-*` 色值保持不变（验证：文件含上述变量且不再出现「antd」字样；页面主色按钮与导航激活态同为 `#4c8ef7`）

## 2. 常量与标签色

- [x] 2.1 `src/diff/constants.js` 的 `STATUS_COLORS` 改为 EP 标签类型（pending `info`、processing `primary`、completed `success`、failed `danger`），注释改为「结论状态 → Element Plus 标签类型」（验证：`pnpm test` 通过，且文件无 antd 字样）

## 3. 详情页组件替换

- [x] 3.1 `src/views/MatchResultDetail.vue`：`a-button type="link"` → `el-button link type="primary"`；`a-spin` → `v-loading` + `element-loading-text="正在加载对照…"`（EP 无 Spin 组件，保留 `.spin-holder` 尺寸容器）；两个 `a-result` → `el-result`（`status` → `icon`，保留 `title`/`sub-title`/`#extra` 按钮）（验证：该文件无 `<a-` 标签，`pnpm build` 通过；浏览器核对加载态出现「正在加载对照…」、404 态显示「这条结论不可渲染」与返回按钮、失败态显示重试与返回按钮，点击返回带回列表 query）

## 4. 定时任务表单替换

- [x] 4.1 `src/components/schedule/ScheduledTaskForm.vue`：`a-form` → `el-form :model="form" label-position="top"`；`a-form-item` → `el-form-item :label :required :error="errors.xxx || ''"`；`a-input` → `el-input v-model`（保留 `maxlength`/`disabled`/`placeholder`/`@blur`）；`a-select` → `el-select v-model` + `el-option v-for`（验证：该文件无 `<a-` 标签；浏览器核对四个字段必填错误红字可见（若 `:error` 不显示改用 `#error` 插槽）、修改字段后旧错误消失、点选器生成表达式与实时预览正常、服务端错误按字段归位且弹窗不关闭）

## 5. 定时任务列表页替换

- [x] 5.1 `src/views/ScheduledTaskList.vue`：`message` → `ElMessage`；表头 `a-select` → `el-select` + `el-option`（传 `:empty-values="[null, undefined]"`，不生效则加 `placeholder="全部"`）；`a-button` → `el-button`（刷新/新建/重试/编辑/删除，link 补 `type`）；两个 `a-alert` → `el-alert`（`:message` → `title`，错误条「重试」放默认插槽，warning 条保留 `closable` + `@close`）（验证：该文件无 `<a-` 标签、无 `ant-design-vue` 导入；浏览器核对加载失败条含重试按钮且点击重新请求、启停/删除失败出现可关闭 warning 条、任务类型下拉回显与切换回第一页）
- [x] 5.2 `ScheduledTaskList.vue` 表格重写：`a-table` → `el-table`（`row-key="id"`、`v-loading="loading"`、列 `v-for` 按 `columns` 渲染，`name` 列 `min-width: 220` 使总宽 1200，`actions` 列 `fixed="right"`，省略列用 `.cell-ellipsis` + 原生 `title`，`#empty` 放 `el-empty`）；分页拆为独立 `el-pagination`（`layout="total, sizes, prev, pager, next"`、`page-sizes` 取 `SIZE_OPTIONS`、`@current-change` 写 `page`、`@size-change` 写 `page: 1, size`），删除 `onTableChange` 与旧 `pagination` 里 antd 专属配置（验证：该文件无 `a-table`/`pagination` 的 `showSizeChanger`/`pageSizeOptions`；浏览器核对列齐全、分页切页与每页条数回第一页且地址同步、「共 N 条」为中文、四种空态文案、窄窗横向滚动时操作列固定可见、悬停中文描述显示完整描述与原始 cron）
- [x] 5.3 `ScheduledTaskList.vue` 弹窗与行内操作：`a-modal` → `el-dialog`（`v-model="editorOpen"`、`width="520px"`、`destroy-on-close`、关闭相关开关绑定 `!submitting`、`#footer` 放取消与「保存/创建」按钮，确定按钮 `:loading="submitting"` 调 `onModalOk`）；`a-popconfirm` → `el-popconfirm`（删除按钮放 `#reference`、`confirm-button-text`/`cancel-button-text`、`confirm-button-type="danger"`（版本不支持则接受默认色）、`@confirm="onDelete(record)"`）；`a-switch` → `el-switch :model-value` + 值参数 `@change`（验证：浏览器核对新建/编辑成功关闭并提示、提交中取消/Esc/遮罩/右上角均无法关闭、取消后重开表单初值正确、删除确认点取消不删、点删除后按钮 loading 且成功后列表刷新、启停成功保持且失败回弹并提示、请求中开关加载态不可重复切换）

## 6. 结论列表页替换

- [x] 6.1 `src/views/MatchResultList.vue` 过滤控件：两个 `a-select` → `el-select` + `el-option`（`:model-value`、`@change`、`:empty-values="[null, undefined]"`，不生效则 `placeholder="全部"`）；`a-input-search` → `el-input`（`:model-value="keywordInput"`、`clearable`、`:maxlength`、`@update:model-value="onKeywordValue"`、`@keyup.enter="commitKeyword"`，去掉放大镜）；`a-checkbox` → `el-checkbox :model-value` + `onScopeChange(checked)`（去掉 `event.target.checked` 解包，缓存写入与 URL 更新逻辑不变）；`a-button` → `el-button`；`a-alert` → `el-alert`（重试按钮默认插槽）（验证：该文件无 `<a-` 标签；浏览器核对三个过滤控件左侧标签与宽度不变、下拉回显「全部」、切换任务类型级联账号并回第一页、地址直开/后退/非法参数规范化正确、关键词防抖约 300ms 提交且 Enter 立即提交、点清空回到无关键词、勾选写本地缓存并改地址、刷新后保持勾选）
- [x] 6.2 `MatchResultList.vue` 表格重写：`a-table` → `el-table`（`row-key="id"`、`v-loading="loading"`，列 `v-for` 按 `columns` 渲染，`input`/`reference` 列 `min-width: 212` 使总宽 1580，`actions` 列 `fixed="right"`，空态 `#empty` 放 `el-empty`）；`a-tag` → `el-tag` 用 EP type（`RESULT_COLORS` 改为 `suspectedUnreviewed: 'warning'`、`notCompared/pending: 'info'`、`processing: 'primary'`、`failed: 'danger'`；`STATUS_COLORS` 直接作 type；早于审核完成时间 tag 用 `type="warning"`）；`a-tooltip` → `el-tooltip`（`content` 属性）；分页拆为独立 `el-pagination`（同 5.2 语义，`@current-change`/`@size-change` 写回 URL，`size` 变更回第一页），删除 `onTableChange`（验证：该文件无 `a-table`/`a-tag`/`a-tooltip`/`showSizeChanger`；浏览器核对 10 列顺序与「操作」列固定、900x800 滚到最左/最右表头表体对齐且操作列始终可见、1700x1000 各列对齐、发布时间列的早于审核 tag 位于时间下方不溢出、结果列计数配色与文字意图正确且提示 tooltip 可见、状态 tag 为中文且色义正确、四种空态文案与加载失败清空列表后重试、禁用「查看详情」tooltip 仍可见）

## 7. 集成验收

- [x] 7.1 运行 `pnpm test`，确认全部既有单测通过（验证：退出码 0，无失败用例）
- [x] 7.2 运行 `pnpm build`，确认构建通过且无未解析组件（验证：退出码 0，无与 `a-*` 组件相关的告警）
- [x] 7.3 全仓残留检查：`src/`、`vite.config.js`、`package.json` 不再出现 `ant-design-vue`、`AntDesignVueResolver` 或 `<a-[a-z-]` 标签（`CronInput.vue` 的 `theme="ant"` 与 `@vue-js-cron/light` 主题注释属库内命名，予以保留）（验证：搜索无其他匹配）
- [x] 7.4 浏览器按三份 spec 场景完整走查（可配 `BACKEND_ORIGIN` 指向 `scripts/preview-stub.mjs` 假数据）：结论列表、结论详情、定时任务列表与新建/编辑/删除/启停，核对保持白色亮色风格，记录任何与 EP 默认观感相关的已知差异（验证：所有场景与改造前行为一致，无控制台报错）
