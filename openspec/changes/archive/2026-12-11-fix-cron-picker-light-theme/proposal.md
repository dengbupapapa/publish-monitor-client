# Proposal

## Why

应用已切换为白色亮色主题，但定时任务新建/编辑弹窗里的「任务规则」下拉面板仍然是黑底。原因是 `CronInput.vue` 外层保留了暗色主题时期加上的 `dark` 类，命中 `@vue-js-cron/light` 内置的 `.dark .ant .cl-menu { --cl-bg-color: #1f1f1f }` 规则，把下拉菜单写死成深色。这处遗留让亮色主题下的表单出现一块突兀的黑区，也属于上次主题切换的收尾遗漏。

## What Changes

- 移除 `src/components/cron/CronInput.vue` 模板外层容器上的 `dark` 类，让点选器落回库内置的 `.ant` 亮色主题（白底菜单、antd 风格阴影与圆角）
- 同步改写该处注释：说明为何不再需要 `dark` 祖先，避免后来者按旧注释把 `dark` 加回去
- 不改变 `--cl-*` 变量覆盖（文字、边框、选中态仍对齐项目亮色变量）

## Capabilities

### New Capabilities

<!-- 无：纯样式缺陷修复，不引入新能力 -->

### Modified Capabilities

<!-- 无：任务规则的校验、生成、预览等行为完全不变，仅下拉面板配色改变。 -->

## Impact

- **代码改动集中在一个文件**：`src/components/cron/CronInput.vue`（模板类名 1 处 + 注释 1 处）
- **无 API、数据结构、依赖变更**
- **无后端影响**
- 影响范围限于定时任务新建/编辑弹窗中的任务规则点选器
