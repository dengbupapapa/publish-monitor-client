# Design

## Context

现状（见 proposal.md - Why）：5 个含 UI 的 `.vue` 文件使用 18 种 antd 标签，全部由 `vite.config.js` 的 `AntDesignVueResolver` 按需解析；主色 `#4c8ef7`、圆角 6px、字体通过 `App.vue` 的 `a-config-provider :theme` token 下发；`ScheduledTaskList.vue` 用 `message`，`main.js` 引 antd `reset.css`。`src/diff/**`、`src/components/diff/**`、`src/components/cron/**` 无 antd 依赖（`CronLight` 的 `theme="ant"` 是 `@vue-js-cron/light` 自带主题类名，保留）。

约束：三个 spec 的验收场景全部是行为/文案，迁移后必须逐条保持；视觉不逐项对齐，保持白色亮色风格，标记色表达语义即可（用户已确认）。

## Goals / Non-Goals

**Goals:**

- 用 `element-plus@^2.10.2` 全量替换 `ant-design-vue`，项目内不再出现 `ant-design-vue` / `a-*` 标签 / `AntDesignVueResolver`。
- 每个页面的交互状态机（URL 过滤与分页、级联、防抖、回退、空态区分、开关回弹、删除确认、弹窗表单校验与服务端错误归位）与改造前等价。
- 接入层尽量薄：只覆写主色相关 CSS 变量，其余用 EP 默认。

**Non-Goals:**

- 不做像素级视觉对齐（圆角、字号、间距、alert 版式、插图风格均用 EP 默认）。
- 不做暗色主题、不做按需引入、不改任何接口/文案/地址参数/业务逻辑。
- 不改 `src/diff/**` 算法与 `--pm-*` 色值，不改详情页自绘对照区。

## Decisions

### D1: 全量引入并移除 unplugin 解析器

`main.js`：

```text
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
app.use(ElementPlus, { locale: zhCn })
```

- 移除 `ant-design-vue/dist/reset.css` 与 `unplugin-vue-components` 依赖、`AntDesignVueResolver` 配置。
- 移除 `App.vue` 的 `a-config-provider` 与 `import { theme }`；locale 在 `app.use` 里全局配置，不再需要 `el-config-provider` 包裹。
- 选全量而非按需的理由：项目只有 4 个 UI 文件，按需收益极小；按需模式下 `ElMessage`（函数式 API）与 `v-loading`（指令）的样式/注册需要手工补，是主要踩坑源。代价是包体积增加，可接受。
- 不引入 `@element-plus/icons-vue`：EP 内部图标（下拉箭头、清空、弹窗关闭、alert、result）随 `element-plus` 自带；唯一由 antd 内建提供图标的是 `a-input-search` 的放大镜，去掉它不影响 spec（300ms 防抖自动提交 + Enter 立即提交保留）。

### D2: 主题只对齐主色，`--pm-*` 不动

- `src/styles/app.css` 的 `:root` 增加 EP 变量：`--el-color-primary: #4c8ef7` 与同规则派生色阶（`light-3/5/7/8/9` = 与白色按 30/50/70/80/90% 混合，`dark-2` = 与黑色按 20% 混合），`--el-font-family` 与 body 字体一致。圆角、字号、其他组件变量全部用 EP 默认。
- 理由：`--pm-accent`、导航激活态已是 `#4c8ef7`，不覆写会出现导航蓝与控件蓝两个蓝；只改这一个变量族可让全站主色统一，成本 1 个 CSS 块。
- `--pm-*`（含对照区语义红/黄/灰）与 `MatchResultList.vue` 的 summary 系列色值保持不变，只把 `app.css` 里「与 antd 亮色 token 对齐」的注释改为如实描述当前取值来源。
- 标记色映射用 `el-tag` 原生 `type`（不传 `color` 做定制）：

| 常量 | 值 | 说明 |
| --- | --- | --- |
| `STATUS_COLORS.pending` | `info` | 灰，原 `default` |
| `STATUS_COLORS.processing` | `primary` | 蓝 |
| `STATUS_COLORS.completed` | `success` | 绿 |
| `STATUS_COLORS.failed` | `danger` | 红，原 `error` |
| `RESULT_COLORS.suspectedUnreviewed` | `warning` | 黄，原 `warning` |
| `RESULT_COLORS.notCompared` / `pending` | `info` | 灰，原 `default` |
| `RESULT_COLORS.processing` | `primary` | 蓝 |
| `RESULT_COLORS.failed` | `danger` | 红，原 `error` |
| 早于审核完成时间 tag | `warning` | spec 写「淡黄色」，EP warning 为浅橙黄，语义满足即可（用户已确认） |

`src/diff/constants.js` 中 `STATUS_COLORS` 的注释同步改为「结论状态 → Element Plus 标签类型」；无单测断言这些常量。

### D3: 表格 → `el-table` + 显式列模板 + 独立 `el-pagination`

两个列表页统一模式，保留现有 `columns` 数组作为列元数据，模板用 `v-for` 渲染 `<el-table-column>`，单元格仍按 `column.key` 分支（把 `#bodyCell` 内容搬进每列 `#default="{ row }"`，`record` → `row`）：

```text
<el-table :data="rows" row-key="id" v-loading="loading">
  <el-table-column v-for="col in columns" :key="col.key"
    :label="col.title" :width="col.width" :min-width="col.minWidth"
    :fixed="col.fixed">
    <template #default="{ row }"> ...按 col.key 分支... </template>
  </el-table-column>
  <template #empty><el-empty :description="emptyDescription" /></template>
</el-table>
<el-pagination layout="total, sizes, prev, pager, next"
  :total="..." :page-sizes="SIZE_OPTIONS" :current-page="state.page"
  :page-size="state.size" @current-change="..." @size-change="..." />
```

- 横向滚动宽度：antd 的 `scroll.x` 是表格最小宽度，EP 由列 `width`/`min-width` 之和决定，按原值换算：
  - 结论列表：固定列宽合计 1156（72+150+170+170+240+96+170+88），`input` 与 `reference` 两列设 `min-width: 212`，合计 1580，与 `scroll.x: 1580` 一致；`actions` 列 `fixed="right"`。
  - 定时任务列表：固定列宽合计 980（72+150+140+220+88+180+130），`name` 列设 `min-width: 220`，合计 1200，与 `scroll.x: 1200` 一致；`actions` 列 `fixed="right"`。
  - EP 列 `width` 是固定宽、`min-width` 是可伸展下限；两个列表里原先无宽度的弹性列改 `min-width`，其余保持 `width`。
- 省略与悬停：原 `ellipsis: true` 的列不依赖 EP `show-overflow-tooltip`（它自带的 tooltip 会与单元格内原生 `title` 提示重复），改为列内 span 用 `.cell-ellipsis`（overflow hidden + text-overflow ellipsis + nowrap）配合现有或补上的原生 `title`，保持 spec 的「悬停可见完整名」。
- `:loading` → `v-loading` 指令（全量引入下可用）；`size="middle"` 删除（EP 无该 medium 尺寸，用默认）。
- 分页拆出表格：`el-pagination` 单独放表格下方、右对齐；`layout="total, sizes, prev, pager, next"` 配合 zh-cn 得到「共 N 条」与每页条数切换。事件处理：
  - `@current-change="(page) => updateQuery({ page })"`
  - `@size-change="(size) => updateQuery({ page: 1, size })"`（EP 不保证切每页条数自动回第一页，显式写 `page: 1` 与 antd 行为对齐；若同时触发 current-change=1，写入相同 query 幂等）
  - 状态仍完全由 URL 驱动，不引入本地分页 ref。
- 空态：`#empty` 插槽放 `el-empty :description="emptyDescription"`，四种空态文案与 `errorMessage ? [] : rows` 的清空逻辑不变。

### D4: 下拉 → `el-select` + `el-option`，显式处理「全部」的空串值

- 用 `:model-value` + `@change` 维持受控（状态来自 URL）；选项用 `el-option v-for` 渲染，不依赖 EP 2.10.5 才有的 `options` 属性（依赖里写的是 `^2.10.2`，不赌解析结果）。
- 关键风险是「全部」选项 `value: ''`：EP 默认把 `''` 视为空值，受控值为 `''` 时可能显示占位空白而非「全部」。处理：给 `el-select` 传 `:empty-values="[null, undefined]"`，让 `''` 作为合法选中值参与回显；若 2.10.2 起实际行为仍不符，退化方案是 `placeholder="全部"`（仅影响显示，不改变选项 value 与请求参数）。
- 事件语义不变：`@change` 得到的是选中值（与 antd 相同），`onJobTypeChange` / `onBizScopeChange` / `onFilterChange` 的入参与 URL 写入逻辑不改。
- 宽度沿用现有类（`.dimension-filter` 180px、`.type-filter` 200px）；EP 2.5+ 的 `el-select` 默认宽 100%，这些类仍必要。

### D5: 输入与勾选

- 关键词框：`a-input-search` → `el-input`，`:model-value="keywordInput"` + `clearable` + `:maxlength="KEYWORD_MAX_LENGTH"` + `@update:model-value="onKeywordValue"` + `@keyup.enter="commitKeyword"`；`allow-clear` → `clearable`（点击清空会走 `update:model-value('')` → 现有防抖 → `commitKeyword`）。占位文案「按稿件名检索」与 `aria-label="搜索"` 保留，不加重试/搜索图标。
- 关注集勾选：`a-checkbox :checked @change="onScopeChange(event)"` → `el-checkbox :model-value="attentionOnly" @change="onScopeChange"`；EP `@change` 直接传布尔值，`onScopeChange` 改为接收 `checked` 参数，去掉 `event.target.checked` 解包；`cachedAttention`、`writeAttentionOnly`、`updateQuery({ scope, page: 1 })` 逻辑不动。`title` 属性透传保留。
- 启停开关：`el-switch :model-value="record.enabled" :loading :disabled @change="(checked) => onEnabledChange(record, checked)"`；`@change` 传布尔值，数据只在接口成功后改回源对象，失败时受控值不变即回弹。

### D6: 弹窗、确认与表单

- 新建/编辑弹窗：`a-modal` → `el-dialog`，`v-model="editorOpen"`、`width="520px"`、`destroy-on-close`（保留重开时表单重新初始化）、`:close-on-click-modal="!submitting"`、`:close-on-press-escape="!submitting"`、`:show-close="!submitting"`；EP 无内建确定/取消按钮与 `confirm-loading`，用 `#footer` 放两个 `el-button`：取消（`:disabled="submitting"`，点击置 `editorOpen = false`）、确定（`:loading="submitting"`，点击调用现有 `onModalOk`，文案按 `editorMode` 取「保存」/「创建」）。`formRef.submit()` / `applyServerError()` 链路不变。
- 删除确认：`a-popconfirm` → `el-popconfirm`，触发按钮放 `#reference` 插槽，`:title` 文案不变，`confirm-button-text="删除"`、`cancel-button-text="取消"`、`confirm-button-type="danger"`、`@confirm="onDelete(record)"`；删除按钮保持 `link` + `type="danger"` + `:loading`/`:disabled`（`deletingIds`），确认后浮层关闭、按钮转 loading 防重复点击。若装到的版本没有 `confirm-button-type`，接受默认确认按钮颜色（语义文案仍为「删除」），不为此引入 `ElMessageBox`。
- 表单：`a-form layout="vertical"` → `el-form :model="form" label-position="top" @submit.prevent`；`a-form-item :validate-status :help` → `el-form-item :label :required :error="errors.xxx || ''"`（自定义 `errors` 对象仍唯一数据源，不需要 rules）；`a-input v-model:value` → `el-input v-model`（`:maxlength`、`:disabled`、`placeholder`、`@blur` 保留）；`a-select v-model:value :options` → `el-select v-model` + `el-option v-for`。表单项内的表单级错误段落、任务规则（`CronInput`）不改。
- 提示条：`a-alert` → `el-alert`，`:message` → `title`，`show-icon`/`type`/`description`/`closable` 同名；EP 无 `#action` 插槽，错误条的「重试」按钮改放默认插槽（默认插槽承载描述区），结构为「说明文字 + 重试按钮」；关闭事件 `@close` 驱动 `actionError = ''`。
- 消息提示：`import { message } from 'ant-design-vue'` → `import { ElMessage } from 'element-plus'`，`message.success(...)` → `ElMessage.success(...)`。
- 按钮：`a-button` → `el-button`；`type="link"` 改为 `link type="primary"`（原 antd link 是主色字），删除按钮用 `link type="danger"`；`type="primary"`、`:loading`、`size="small"` 同名。

### D7: 详情页三态

- `a-result` → `el-result`，`status="warning"`/`"error"` → `icon="warning"`/`"error"`，`title`、`sub-title`、`#extra` 同名保留（两个按钮放 `#extra`）。
- `a-spin size="large" tip` → `v-loading="true"` + `element-loading-text="正在加载对照…"` 放在 `.spin-holder` 容器上（EP 没有 Spin 组件；`.spin-holder` 继续撑开 160×120 区域）。
- `a-button` 同上；页头公众号名、坐标版本、返回列表 query 透传逻辑不动。
- `a-tooltip` → `el-tooltip`，`:title`/`title` → `content`；子元素已是单根 span / el-tag，满足 EP 要求（结论列表「结果」提示与禁用「查看详情」提示两处）。

### D8: 注释与遗留名清理

- `src/diff/constants.js`：`STATUS_COLORS` 注释与值见 D2。
- `src/styles/app.css` 头注释改为描述当前取值用途，不再写「与 antd token 对齐」。
- `App.vue` 中「避免一半 antd 一半自绘」的注释随 config-provider 一并移除，导航样式保留。
- `src/components/cron/CronInput.vue` 的 `theme="ant"` 及注释保留（指 `@vue-js-cron/light` 的 `ant` 主题类，与 ant-design-vue 无关）。
- README 未提及组件库，不需要改。

## Risks / Trade-offs

- [「全部」选项 `value: ''` 在 `el-select` 里不回显] → `:empty-values="[null, undefined]"`；不生效则 `placeholder="全部"`，已列入浏览器验收项
- [`el-table` 固定右列 + 横向滚动与 antd 表现不同（列错位、固定列遮挡、滚动宽度不足）] → 按 D3 的宽度换算固定 `width`/`min-width` 之和为 1580/1200；用 `scripts/preview-stub.mjs` 假数据在 900x800（滚到最左/最右）与 1700x1000 核对表头表体对齐、操作列始终可见（沿用未归档变更 polish-match-result-list-columns 的验收场景）
- [`el-form-item :error` 在无 rules 时不稳定显示红字] → 若行为不符，改用 `#error` 插槽渲染 `errors.xxx`；不改变 `validateForm`/`classifyScheduleError` 逻辑
- [`el-dialog` 提交中仍可被 Esc/右上角关闭，或 `destroy-on-close` 重开未重置表单] → D6 三个关闭开关绑定 `!submitting`，取消按钮 `:disabled="submitting"`；重开验证「编辑→取消→新建」表单初值正确
- [`el-alert` 默认插槽放按钮版式或 `@close` 事件不可用] → 关闭不可用时以 `v-if="actionError"` + 自定义关闭按钮替代；样式不要求对齐
- [`el-popconfirm` 没有 `confirm-button-type` 或 `@change` 事件签名与预期不同] → 已在 D6/D5 给出退路；实现后第一时间在浏览器验证删除与开关
- [`el-table` 列内 `show-overflow-tooltip` 与原生 `title` 重复提示] → 不用该属性，改用 `.cell-ellipsis` 原生 title 方案
- [单测不覆盖 UI，回归只能靠手工] → `pnpm test` 保底纯函数基线；`pnpm build` 验证无 `a-*` 未解析组件；浏览器按三份 spec 的场景走查列表/详情/定时任务
- [依赖解析到 2.10.2 还是更高 2.x 的行为差异] → 设计不依赖 2.10.5+ 的 `options` 简写；安装后记录实际版本，`pnpm-lock.yaml` 一并提交

## Migration Plan

1. `pnpm remove ant-design-vue unplugin-vue-components`、`pnpm add element-plus@^2.10.2`（更新 `package.json` 与 `pnpm-lock.yaml`）。
2. 改接入层：`vite.config.js` 去解析器、`main.js` 全量注册 + `zh-cn` + `index.css`、`App.vue` 去 config-provider、`app.css` 加主色变量与注释。
3. 改 `src/diff/constants.js` 的 `STATUS_COLORS` 与注释。
4. 改视图：`MatchResultDetail.vue`（最小）→ `ScheduledTaskForm.vue` → `ScheduledTaskList.vue`（表格 + 弹窗 + 确认）→ `MatchResultList.vue`（表格 + select + 输入 + 勾选）。
5. `pnpm test`、`pnpm build`，确认全仓无 `ant-design-vue` 与 `<a-` 标签残留。
6. 用浏览器（可配 `BACKEND_ORIGIN` 指向 `scripts/preview-stub.mjs`）按 spec 场景走查并记录视觉差异。

回滚：一次提交整体回退到 `ant-design-vue`，无数据/接口侧改动，无迁移状态残留。
