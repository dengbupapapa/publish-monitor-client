# Proposal

## Why

应用从创建之初就是暗色主题，但实际使用场景（白天办公环境、长时间盯屏）下，白底界面更清爽柔和。Ant Design Vue 的暗色算法与项目自定义 CSS 变量（`--pm-*` 系列）共同支撑了当前暗色，切换成白色是一次视觉基调整体反转，不涉及任何功能逻辑或接口变更。

## What Changes

- 将 Ant Design Vue 主题算法从 `theme.darkAlgorithm` 切换为 `theme.defaultAlgorithm`，使所有 antd 组件自动变为亮色
- 反转 `src/styles/app.css` 中 `:root` 下的 7 个 CSS 变量（背景、面板、分割线、文字、强调色等），从暗色系转为亮色系
- 调整 `src/styles/diff.css` 中在暗色背景下依赖的硬编码色值：链接色 `.rendered a`、降级提示 `.degraded`、斜纹背景 `.empty-side`、选中/高亮半透明层
- 调整 `src/views/MatchResultList.vue` 中差异汇总标签的硬编码语义色（`#6fdc8c`/`#ff8b8b`/`#ffd28a`），在白色背景上提升对比度

## Capabilities

### New Capabilities

<!-- 无：纯视觉调整，不引入新的功能能力 -->

### Modified Capabilities

<!-- 无：现有三个 capability 的功能行为完全不变，仅视觉外观改变。 -->

## Impact

- **代码改动集中在 4 个文件**：
  - `src/App.vue` — 主题算法切换
  - `src/styles/app.css` — CSS 变量值反转
  - `src/styles/diff.css` — 硬编码色值 + 半透明背景调整
  - `src/views/MatchResultList.vue` — 差异标签硬编码色值
- **无 API、接口、数据结构变更**
- **无依赖变更**（ant-design-vue 和 Vue 均保留不变）
- **无后端影响**
