/**
 * 记录视图的桥接层。
 *
 * 详情接口给的是「记录行 + 区间行」两张扁平表，而对照区要的是
 * 「一条记录两侧各有几段、摘要是什么」。这一层只做重组与切分，
 * 不改判定结果。
 */

import {
  DEFAULT_UNIT,
  SIDES,
  SUMMARY_MAX_CHARS,
  TEXT_JOINER,
  UNIT_BY_CONTENT_TYPE,
} from './constants.js'

/** 列表结果列参与计数的类别；顺序即展示顺序。 */
export const COUNTED_KINDS = ['added', 'removed', 'replaced', 'speechRisky', 'speechUnclear']

/** 非正文段的类别键：详情改标为「非正文」，列表不计入任何类别。 */
export const NON_BODY_KIND = 'nonBody'

/**
 * 派生记录类别：列表计数与详情记录共用同一口径。
 *
 * 优先级固定：言论判定优先于非正文判定（后端只为 `non_body_type == other`
 * 的记录判 `speech`），其余记录回退原始变化方向。
 *
 * @param {{speech?:unknown, non_body_type?:unknown, change_kind?:unknown}} row
 * @returns {string}
 */
export function classifyRecord(row = {}) {
  const speech = String(row.speech ?? '').trim().toLowerCase()
  if (speech === 'risky') return 'speechRisky'
  if (speech === 'unclear') return 'speechUnclear'

  const nonBodyType = String(row.non_body_type ?? '').trim().toLowerCase()
  if (nonBodyType === 'other') return NON_BODY_KIND

  return String(row.change_kind || '')
}

/**
 * 把区间行按 `record_id + side` 归拢，两侧都按 `seq` 还原顺序。
 *
 * @param {Array<{record_id:string,side:string,seq:number,start:number,end:number}>} ranges
 * @returns {Map<string, {reference: Array, input: Array}>}
 */
export function groupRanges(ranges) {
  const grouped = new Map()
  for (const row of ranges || []) {
    const key = String(row.record_id ?? '')
    if (!grouped.has(key)) grouped.set(key, { reference: [], input: [] })
    const entry = grouped.get(key)
    const side = String(row.side || '')
    if (!entry[side]) continue
    entry[side].push({ seq: Number(row.seq) || 0, start: Number(row.start) || 0, end: Number(row.end) || 0 })
  }
  for (const entry of grouped.values()) {
    for (const side of SIDES) entry[side].sort((a, b) => a.seq - b.seq)
  }
  return grouped
}

/**
 * 按区间从正文切出摘要；空侧得到空串。
 *
 * 连接符与后端 `side_text` 一致，超出上限时截断——卡片本来就是
 * 单行省略，截断只是避免把整段正文塞进节点。
 *
 * @param {string} body 该侧正文
 * @param {Array<{start:number,end:number}>} ranges 已按 `seq` 排序
 * @param {number} [maxChars]
 * @returns {string}
 */
export function sliceSummary(body, ranges, maxChars = SUMMARY_MAX_CHARS) {
  const text = ranges.map((range) => body.slice(range.start, range.end)).join(TEXT_JOINER)
  if (text.length <= maxChars) return text
  return text.slice(0, maxChars) + '…'
}

/**
 * 生成对照区消费的记录视图。
 *
 * @param {Array} records 接口返回的记录行（扁平）
 * @param {Array} ranges 接口返回的区间行（扁平）
 * @param {{reference:string, input:string}} bodies 两侧正文
 * @returns {Array} 按 `ord` 升序的记录视图
 */
export function buildRecordViews(records, ranges, bodies) {
  const grouped = groupRanges(ranges)

  return (records || [])
    .slice()
    .sort((a, b) => (Number(a.ord) || 0) - (Number(b.ord) || 0))
    .map((row) => {
      const id = String(row.record_id ?? '')
      const perSide = grouped.get(id) || { reference: [], input: [] }
      const view = {
        id,
        ord: Number(row.ord) || 0,
        kind: classifyRecord(row),
        changeType: String(row.change_type || ''),
        contentType: String(row.content_type || ''),
        unit: UNIT_BY_CONTENT_TYPE[row.content_type] || DEFAULT_UNIT,
        speechReason: String(row.speech_reason ?? '').trim(),
      }

      for (const side of SIDES) {
        const items = perSide[side] || []
        const scope = items.map((item) => ({ start: item.start, end: item.end }))
        view[side] = {
          ranges: scope,
          count: scope.length,
          text: sliceSummary(bodies?.[side] || '', scope),
          empty: scope.length === 0,
        }
      }

      return view
    })
}

/**
 * 把某侧全部区间摊平成注入用的间隔，按起点升序。
 *
 * @param {Array} views `buildRecordViews` 的结果
 * @param {string} side 侧标识
 * @returns {Array<{start:number,end:number,rid:string,kind:string}>}
 */
export function collectSpans(views, side) {
  const spans = []
  for (const view of views) {
    for (const range of view[side]?.ranges || []) {
      spans.push({ start: range.start, end: range.end, rid: view.id, kind: view.kind })
    }
  }
  return spans.sort((a, b) => a.start - b.start || a.end - b.end)
}

/**
 * 列表页的差异汇总：按派生类别计数，不看区间。
 *
 * 「非正文」记录被排除：既不计数也不计入 `total`；未知变化方向计入
 * `total` 但不进任何已知类别，保留「退为 N 处」的回退。
 *
 * @param {Array<{speech?:unknown, non_body_type?:unknown, change_kind:string}>} records 记录行
 * @returns {{added:number, removed:number, replaced:number, speechRisky:number, speechUnclear:number, total:number}}
 */
export function summarizeChanges(records) {
  const counts = { added: 0, removed: 0, replaced: 0, speechRisky: 0, speechUnclear: 0 }
  let total = 0
  for (const row of records || []) {
    const category = classifyRecord(row)
    if (category === NON_BODY_KIND) continue
    total += 1
    if (category in counts) counts[category] += 1
  }
  return { ...counts, total }
}

/** 列表「结果」列的展示分支与固定文案。 */
const RESULT_TEXT = {
  suspectedUnreviewed: { text: '疑似审核未完成', hint: '发布稿件未匹配到内部稿件，疑似没有经过内部审核' },
  notCompared: { text: '未完成比对', hint: '匹配态未知，两侧尚未完成比对' },
  pending: { text: '待核查', hint: '' },
  processing: { text: '核查中', hint: '' },
  failed: { text: '核查失败', hint: '核查未完成，没有产生差异记录' },
  same: { text: '完全一致', hint: '' },
  bodySame: { text: '正文一致', hint: '' },
}

function resultOf(tone) {
  const entry = RESULT_TEXT[tone]
  return { tone, parts: [], text: entry.text, hint: entry.hint }
}

/**
 * 列表页「结果」列的判定。
 *
 * 差异记录为空不等于两侧一致：未匹配、未完成比对、核查失败都会给出空数组，
 * 因此先看记录，再看匹配态，最后看核查状态，先命中者生效。
 *
 * @param {{matched?:number, status?:string, reference?:object|null, records?:Array}} record 列表条目
 * @returns {{tone:'counts'|'same'|'bodySame'|'suspectedUnreviewed'|'notCompared'|'pending'|'processing'|'failed',
 *            parts:Array<{kind:string,count:number}>, text:string, hint:string}}
 */
export function changeSummary(record = {}) {
  const counts = summarizeChanges(record.records)
  if (counts.total > 0) {
    const parts = COUNTED_KINDS.filter((kind) => counts[kind] > 0).map((kind) => ({
      kind,
      count: counts[kind],
    }))
    const known = parts.reduce((sum, part) => sum + part.count, 0)
    // 出现未知方向时只报总数，否则各类别计数之和会小于记录条数
    return known === counts.total
      ? { tone: 'counts', parts, text: '', hint: '' }
      : { tone: 'counts', parts: [], text: `${counts.total} 处`, hint: '' }
  }

  // 原本有差异记录但全部是「非正文」时，不能读成疑似审核未完成
  const excludedOnly = (record.records || []).length > 0
  const matched = Number(record.matched)
  if (!excludedOnly && (matched === 0 || !record.reference)) return resultOf('suspectedUnreviewed')
  if (matched === 2) return resultOf('notCompared')
  if (matched !== 1 && !excludedOnly) return resultOf('suspectedUnreviewed')

  const status = String(record.status || '').toLowerCase()
  if (status === 'pending') return resultOf('pending')
  if (status === 'processing') return resultOf('processing')
  if (status === 'failed') return resultOf('failed')
  // 记录全被排除为「非正文」时剩下的只是正文一致，与两侧无差异记录区分开
  return resultOf(excludedOnly ? 'bodySame' : 'same')
}

/**
 * 把时间取值解析成毫秒时间戳；空值与无法解析的值返回 null。
 *
 * 解析方式与列表页 `formatTime()` 一致，保证「显示的时间」与「比较的时间」同源。
 *
 * @param {unknown} value
 * @returns {number|null}
 */
function toTimeMs(value) {
  if (value === null || value === undefined || value === '') return null
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

/**
 * 判断发布稿件的发布时间是否严格早于内部稿件的审核完成时间。
 *
 * 只看两侧原始时间戳，与匹配态、核查状态无关；任一侧缺失或无法解析、
 * 内部稿件缺失（`reference` 为 null）或两侧相等时返回 false。
 *
 * @param {{input?:{source_post_time?:unknown}, reference?:{source_complete_time?:unknown}|null}} record 列表条目
 * @returns {boolean}
 */
export function isPostBeforeReview(record = {}) {
  const post = toTimeMs(record?.input?.source_post_time)
  const complete = toTimeMs(record?.reference?.source_complete_time)
  if (post === null || complete === null) return false
  return post < complete
}
