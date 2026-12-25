import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildRecordViews,
  changeSummary,
  classifyRecord,
  collectSpans,
  groupRanges,
  isPostBeforeReview,
  sliceSummary,
  summarizeChanges,
} from './records.js'

const record = (id, ord, kind, contentType = 'text') => ({
  record_id: id,
  ord,
  change_kind: kind,
  change_type: 'changed',
  content_type: contentType,
})

const range = (recordId, side, seq, start, end) => ({ record_id: recordId, side, seq, start, end })

test('groupRanges 按记录与侧归拢并按 seq 排序', () => {
  const grouped = groupRanges([
    range('r1', 'input', 1, 10, 12),
    range('r1', 'input', 0, 0, 4),
    range('r1', 'reference', 0, 3, 6),
  ])
  assert.deepEqual(
    grouped.get('r1').input.map((item) => item.start),
    [0, 10],
  )
  assert.equal(grouped.get('r1').reference.length, 1)
})

test('buildRecordViews 空侧标注与文本切分', () => {
  const body = '参考正文开头，这里有关键词。'
  const views = buildRecordViews([record('r1', 0, 'added')], [], { reference: body, input: '' })
  assert.equal(views.length, 1)
  assert.equal(views[0].reference.empty, true)
  assert.equal(views[0].reference.text, '')
  assert.equal(views[0].kind, 'added')
})

test('buildRecordViews 多区间按 seq 拼接摘要', () => {
  const reference = '甲乙丙丁戊'
  const views = buildRecordViews(
    [record('r1', 0, 'replaced')],
    [range('r1', 'reference', 1, 3, 4), range('r1', 'reference', 0, 1, 2)],
    { reference, input: '' },
  )
  assert.equal(views[0].reference.count, 2)
  assert.equal(views[0].reference.text, '乙\n丁')
  assert.equal(views[0].reference.empty, false)
})

test('buildRecordViews 图片按张计数', () => {
  const views = buildRecordViews([record('r1', 0, 'removed', 'image')], [], { reference: '', input: '' })
  assert.equal(views[0].unit, '张')
})

test('buildRecordViews 记录按 ord 升序', () => {
  const views = buildRecordViews([record('b', 2, 'added'), record('a', 1, 'added')], [], {
    reference: '',
    input: '',
  })
  assert.deepEqual(
    views.map((view) => view.id),
    ['a', 'b'],
  )
})

test('sliceSummary 超出上限时截断', () => {
  const body = 'x'.repeat(30)
  const text = sliceSummary(body, [{ start: 0, end: 30 }], 10)
  assert.equal(text, 'x'.repeat(10) + '…')
  assert.equal(sliceSummary(body, [{ start: 0, end: 5 }], 10), 'xxxxx')
})

test('collectSpans 摊平并按起点排序，带上记录标识与方向', () => {
  const views = buildRecordViews(
    [record('r2', 1, 'removed'), record('r1', 0, 'added')],
    [range('r2', 'input', 0, 8, 9), range('r1', 'input', 0, 2, 3)],
    { reference: '', input: '0123456789' },
  )
  const spans = collectSpans(views, 'input')
  assert.deepEqual(spans, [
    { start: 2, end: 3, rid: 'r1', kind: 'added' },
    { start: 8, end: 9, rid: 'r2', kind: 'removed' },
  ])
})

test('summarizeChanges 按方向计数且保留总数', () => {
  const summary = summarizeChanges([
    { change_kind: 'added' },
    { change_kind: 'added' },
    { change_kind: 'removed' },
    { change_kind: 'replaced' },
  ])
  assert.deepEqual(summary, {
    added: 2,
    removed: 1,
    replaced: 1,
    speechRisky: 0,
    speechUnclear: 0,
    total: 4,
  })
})

test('classifyRecord 按言论优先、非正文兜底的优先级派生类别', () => {
  assert.equal(classifyRecord({ change_kind: 'added', speech: 'risky', non_body_type: 'other' }), 'speechRisky')
  assert.equal(classifyRecord({ change_kind: 'added', speech: 'unclear', non_body_type: 'other' }), 'speechUnclear')
  assert.equal(classifyRecord({ change_kind: 'added', speech: 'safe', non_body_type: 'other' }), 'nonBody')
  assert.equal(classifyRecord({ change_kind: 'added', non_body_type: 'other' }), 'nonBody')
  assert.equal(classifyRecord({ change_kind: 'added', speech: 'safe', non_body_type: 'body' }), 'added')
  assert.equal(classifyRecord({ change_kind: 'removed' }), 'removed')
  assert.equal(classifyRecord({ change_kind: 'moved', speech: 'safe' }), 'moved')
})

test('summarizeChanges 排除非正文并统计言论类别', () => {
  const summary = summarizeChanges([
    { change_kind: 'added', non_body_type: 'other', speech: 'risky' },
    { change_kind: 'added', non_body_type: 'other', speech: 'unclear' },
    { change_kind: 'added', non_body_type: 'other', speech: 'safe' },
    { change_kind: 'added', non_body_type: 'other' },
    { change_kind: 'added' },
  ])
  assert.deepEqual(summary, {
    added: 1,
    removed: 0,
    replaced: 0,
    speechRisky: 1,
    speechUnclear: 1,
    total: 3,
  })
})

test('changeSummary 新类别排在原方向之后', () => {
  const result = changeSummary(
    item({
      records: [
        { change_kind: 'added', non_body_type: 'other', speech: 'risky' },
        { change_kind: 'added', non_body_type: 'other', speech: 'unclear' },
        { change_kind: 'added' },
        { change_kind: 'replaced' },
      ],
    }),
  )
  assert.equal(result.tone, 'counts')
  assert.deepEqual(result.parts, [
    { kind: 'added', count: 1 },
    { kind: 'replaced', count: 1 },
    { kind: 'speechRisky', count: 1 },
    { kind: 'speechUnclear', count: 1 },
  ])
})

test('changeSummary 全部记录均为非正文时落到正文一致', () => {
  const result = changeSummary(
    item({
      records: [
        { change_kind: 'added', non_body_type: 'other', speech: 'safe' },
        { change_kind: 'added', non_body_type: 'other' },
      ],
    }),
  )
  assert.equal(result.tone, 'bodySame')
  assert.equal(result.text, '正文一致')
  assert.deepEqual(result.parts, [])
})

test('changeSummary 非正文记录带言论判定时仍计数而非正文一致', () => {
  const result = changeSummary(
    item({
      records: [
        { change_kind: 'added', non_body_type: 'other', speech: 'risky' },
        { change_kind: 'added', non_body_type: 'other', speech: 'safe' },
      ],
    }),
  )
  assert.equal(result.tone, 'counts')
  assert.deepEqual(result.parts, [{ kind: 'speechRisky', count: 1 }])
})

test('buildRecordViews 按统一类别改标并透传言论原因', () => {
  const views = buildRecordViews(
    [
      { ...record('r1', 0, 'added'), non_body_type: 'other', speech: 'risky', speech_reason: '  诱导分享  ' },
      { ...record('r2', 1, 'added'), non_body_type: 'other', speech: 'unclear', speech_reason: '图片看不清' },
      { ...record('r3', 2, 'added'), non_body_type: 'other', speech: 'safe', speech_reason: '无风险' },
      { ...record('r4', 3, 'added'), non_body_type: 'other', speech_reason: '   ' },
    ],
    [],
    { reference: '', input: '' },
  )
  assert.deepEqual(
    views.map((view) => view.kind),
    ['speechRisky', 'speechUnclear', 'nonBody', 'nonBody'],
  )
  assert.equal(views[0].speechReason, '诱导分享')
  assert.equal(views[1].speechReason, '图片看不清')
  assert.equal(views[2].speechReason, '无风险')
  assert.equal(views[3].speechReason, '')
})

test('collectSpans 携带改标后的类别', () => {
  const views = buildRecordViews(
    [{ ...record('r1', 0, 'added'), non_body_type: 'other', speech: 'risky' }],
    [range('r1', 'input', 0, 0, 2)],
    { reference: '', input: '正文' },
  )
  assert.deepEqual(collectSpans(views, 'input'), [
    { start: 0, end: 2, rid: 'r1', kind: 'speechRisky' },
  ])
})

// 列表条目：默认是「匹配成功、已完成、无差异」这一种组合
const item = (patch = {}) => ({ matched: 1, status: 'completed', reference: { id: 1 }, records: [], ...patch })

test('changeSummary 有记录时按方向计数', () => {
  const result = changeSummary(
    item({ records: [{ change_kind: 'added' }, { change_kind: 'added' }, { change_kind: 'replaced' }] }),
  )
  assert.equal(result.tone, 'counts')
  assert.deepEqual(result.parts, [
    { kind: 'added', count: 2 },
    { kind: 'replaced', count: 1 },
  ])
  assert.equal(result.text, '')
})

test('changeSummary 出现未知方向时退为总数', () => {
  const result = changeSummary(
    item({ records: [{ change_kind: 'added' }, { change_kind: 'moved' }, { change_kind: 'reordered' }] }),
  )
  assert.equal(result.tone, 'counts')
  assert.deepEqual(result.parts, [])
  assert.equal(result.text, '3 处')
})

test('changeSummary 未匹配与内部稿件缺失都判为疑似审核未完成', () => {
  const unmatched = changeSummary(item({ matched: 0, reference: null }))
  assert.equal(unmatched.tone, 'suspectedUnreviewed')
  assert.equal(unmatched.text, '疑似审核未完成')
  assert.notEqual(unmatched.hint, '')
  assert.equal(changeSummary(item({ reference: null })).text, '疑似审核未完成')
})

test('changeSummary 匹配态未知判为未完成比对', () => {
  const result = changeSummary(item({ matched: 2 }))
  assert.equal(result.tone, 'notCompared')
  assert.equal(result.text, '未完成比对')
  assert.notEqual(result.hint, '')
})

test('changeSummary 未完成的核查状态各自成档', () => {
  assert.equal(changeSummary(item({ status: 'pending' })).text, '待核查')
  assert.equal(changeSummary(item({ status: 'processing' })).text, '核查中')
  assert.equal(changeSummary(item({ status: 'failed' })).text, '核查失败')
  assert.equal(changeSummary(item({ status: 'failed' })).tone, 'failed')
})

test('changeSummary 仅匹配成功且已完成且无记录才是完全一致', () => {
  const result = changeSummary(item())
  assert.equal(result.tone, 'same')
  assert.equal(result.text, '完全一致')
  assert.deepEqual(result.parts, [])
})

const timedItem = (post, complete, patch = {}) => ({
  matched: 1,
  status: 'completed',
  input: { source_post_time: post },
  reference: complete === null ? null : { source_complete_time: complete },
  ...patch,
})

test('isPostBeforeReview 只在发布严格早于审核完成时为真', () => {
  assert.equal(isPostBeforeReview(timedItem('2026-11-20T09:00:00', '2026-11-21T10:00:00')), true)
  assert.equal(isPostBeforeReview(timedItem('2026-11-21T10:00:00', '2026-11-21T10:00:00')), false)
  assert.equal(isPostBeforeReview(timedItem('2026-11-21T10:00:01', '2026-11-21T10:00:00')), false)
})

test('isPostBeforeReview 内部稿件缺失或时间无效时不为真', () => {
  assert.equal(isPostBeforeReview(timedItem('2026-11-20T09:00:00', null)), false)
  assert.equal(isPostBeforeReview(timedItem(null, '2026-11-21T10:00:00')), false)
  assert.equal(isPostBeforeReview(timedItem('', '2026-11-21T10:00:00')), false)
  assert.equal(isPostBeforeReview(timedItem('not-a-date', '2026-11-21T10:00:00')), false)
  assert.equal(isPostBeforeReview(timedItem('2026-11-20T09:00:00', 'not-a-date')), false)
  assert.equal(isPostBeforeReview({}), false)
})

test('isPostBeforeReview 不依赖匹配态与核查状态', () => {
  const base = timedItem('2026-11-20T09:00:00', '2026-11-21T10:00:00')
  assert.equal(isPostBeforeReview({ ...base, matched: 0, status: 'pending', records: [] }), true)
  assert.equal(isPostBeforeReview({ ...base, matched: 2, status: 'failed' }), true)
})
