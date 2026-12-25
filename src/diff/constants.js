/**
 * 对照区共用常量。
 *
 * 五条注入安全判据的基础正则移植自后端 `src/tools/md_diff_viewer_data.py`，
 * 前端详情页为配合渲染块数自检，在 `inject.js` 中额外追加了本地边界加固，
 * 因此不再与后端 `unsafe_reason` 逐字一致；若需与离线预览页对齐高亮集合，
 * 需另行同步后端判据。
 */

export const SIDE_REFERENCE = 'reference'
export const SIDE_INPUT = 'input'
export const SIDES = [SIDE_REFERENCE, SIDE_INPUT]

// 两侧标签与列表页的「内部稿件名 / 发布稿件名」列名保持一致，全站只有一个叫法
export const SIDE_LABELS = {
  [SIDE_REFERENCE]: '内部稿件',
  [SIDE_INPUT]: '发布稿件',
}

/** 两侧摘要的拼接符，与后端 `side_text` 一致。 */
export const TEXT_JOINER = '\n'

/** 摘要最多展示的字数；超出后截断并加省略号。 */
export const SUMMARY_MAX_CHARS = 120

/** 内容类型 → 计数单位。 */
export const UNIT_BY_CONTENT_TYPE = { text: '处', link: '处', image: '张' }
export const DEFAULT_UNIT = '处'

/** 记录类别 → 展示名；前三个为变化方向，后三个由言论/非正文判定派生。 */
export const KIND_LABELS = {
  added: '新增',
  removed: '删除',
  replaced: '修改',
  speechRisky: '疑似不当言论',
  speechUnclear: '不确定的言论',
  nonBody: '非正文',
}

/** 结论状态 → 展示名。 */
export const STATUS_LABELS = {
  pending: '待核查',
  processing: '核查中',
  completed: '已完成',
  failed: '失败',
}

/** 结论状态 → Element Plus 标签类型。 */
export const STATUS_COLORS = {
  pending: 'info',
  processing: 'primary',
  completed: 'success',
  failed: 'danger',
}

/** 匹配态 → 展示名（0 不匹配、1 匹配、2 未知）。 */
export const MATCHED_LABELS = { 0: '不匹配', 1: '匹配', 2: '未知' }

// ---------------------------------------------------------------------------
// 以下正则是后端 unsafe_reason 五条基础判据所用的正则；前端在其之上
// 追加了换行/空行边界与链接目标端点等本地边界判据。
// `_STARTS_BLOCK` 在原实现里用 re.match(body, start) 锚定在区间起点，
// 这里用 `^(?:...)` 对切片表达同样的锚定语义，不能用 search。
// ---------------------------------------------------------------------------
const BLOCK_PREFIX =
  '[ \\t]{0,3}(?:#{1,6}[ \\t]+|>[ \\t]?|[-*+][ \\t]+|\\d+\\.[ \\t]+|```|\\|)'

export const BLANK_LINE = /\n[ \t]*\n/
export const AT_LINE_START = new RegExp('\n' + BLOCK_PREFIX)
export const STARTS_BLOCK_AT = new RegExp('^(?:' + BLOCK_PREFIX + ')')
export const IMAGE_SPAN = /!\[[^\]]*\]\([^)]*\)/g
export const LINK_SPAN = /(?<!!)\[([^\]]*)\]\(([^)]*)\)/g
