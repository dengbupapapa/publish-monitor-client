# Proposal

## Why

客户端 UI 目前依赖 `ant-design-vue` 4.2.6。团队要统一到 Element Plus（`element-plus@^2.10.2`），同时 `ant-design-vue` 的服务端渲染与暗色生态在项目里并未用到，继续保留只会让依赖、样式与组件写法分叉。

本次把 UI 组件库整体替换为 Element Plus，功能、文案、交互与地址状态语义保持与现有 spec 完全一致；视觉不要求逐项对齐 antd，保持白色亮色风格，标记性颜色只需表达语义意图。

## What Changes

- 依赖：移除 `ant-design-vue`，新增 `element-plus@^2.10.2`；是否引入 `@element-plus/icons-vue@2.3.1` 按需决定（当前评估不需要，搜索框放大镜取消，快捷键 Enter 提交保留）
- 构建接入：`vite.config.js` 移除 `unplugin-vue-components` 与 `AntDesignVueResolver`，改为 `main.js` 全量注册 Element Plus 并引入 `element-plus/dist/index.css`；移除 `ant-design-vue/dist/reset.css`
- 主题与语言：`App.vue` 的 `a-config-provider :theme` 改为 `:root` CSS 变量（仅主色 `--el-color-primary: #4c8ef7` 及派生色阶，圆角/字号沿用 EP 默认）+ `el-config-provider :locale="zhCn"`
- 组件替换（5 个视图/表单文件）：
  - 列表页 ×2：`a-table` → `el-table` + `el-table-column` + 独立 `el-pagination`；`a-select` → `el-select` + `el-option`；`a-alert` → `el-alert`（重试按钮改默认插槽）；`a-tag` → `el-tag`（原生 type 语义映射）；`a-tooltip` → `el-tooltip`；`a-empty` → `el-empty`；`a-checkbox`/`a-switch` 改 `:model-value` + 值参数事件
  - 定时任务页：`a-modal` → `el-dialog` + `#footer` 按钮；`a-popconfirm` → `el-popconfirm`（`#reference` 触发）；`message` → `ElMessage`
  - 定时任务表单：`a-form`/`a-form-item`/`a-input`/`a-select` → `el-form`（`label-position="top"`、`:error`）/`el-input`/`el-select`
  - 详情页：`a-result` → `el-result`（`status` → `icon`）；`a-spin` → `el-spin`；`a-button` link 补 `type="primary"`/`type="danger"`
- 常量与注释：`src/diff/constants.js` 的 `STATUS_COLORS` 值与注释改为 EP 标签类型；`MatchResultList.vue` 的 `RESULT_COLORS` 同步；`app.css` 的 antd 对齐注释更新；`src/diff/**` 与 `src/components/diff/**` 的色值 `--pm-*` 保持不变
- 明确不做：不改业务逻辑、接口、文案、地址参数与行为；不做暗色主题；不定制 antd 像素级视觉；不改 `src/diff/**`、`src/api/**`、`src/stores/**`、`src/components/cron/**`（`CronLight` 的 `theme="ant"` 是它自带主题名，与 ant-design-vue 无关）

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

（无——`match-result-list`、`match-result-detail`、`scheduled-task-list` 描述的是行为与文案，本次是 UI 组件库替换，不改变任何需求语义）

因此本变更在 `.openspec.yaml` 中声明 `skip_specs: true`。

## Impact

- 依赖：移除 `ant-design-vue`、`unplugin-vue-components`；新增 `element-plus@^2.10.2`；更新 `pnpm-lock.yaml`
- 接入：`vite.config.js`、`src/main.js`、`src/App.vue`、`src/styles/app.css`
- 视图与组件：`src/views/MatchResultList.vue`、`src/views/ScheduledTaskList.vue`、`src/views/MatchResultDetail.vue`、`src/components/schedule/ScheduledTaskForm.vue`
- 常量：`src/diff/constants.js`（仅标签色名/注释）
- 测试：`pnpm test` 均为纯函数单测，不覆盖 UI；UI 回归靠 `pnpm build` + 浏览器走查（可用 `scripts/preview-stub.mjs` 假数据）
- API：与服务端契约完全不变
