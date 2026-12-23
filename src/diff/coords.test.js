import assert from 'node:assert/strict'
import test from 'node:test'

import { lexBlocks } from './blocks.js'
import { buildOffsetTable, codepointLength, offsetAt, toRenderOffsets } from './coords.js'
import { unsafeReason } from './inject.js'
import { buildRecordViews } from './records.js'
import { alignmentEntries, planLayout } from './rows.js'

/** 子串在正文里的码点起止；找不到时返回 -1。 */
function codepointRange(text, sub) {
  const chars = [...text]
  const needle = [...sub]
  for (let i = 0; i + needle.length <= chars.length; i += 1) {
    if (needle.every((ch, k) => chars[i + k] === ch)) return { start: i, end: i + needle.length }
  }
  return { start: -1, end: -1 }
}

test('buildOffsetTable 无增补字符时是恒等映射', () => {
  const body = '甲乙丙'
  assert.deepEqual(buildOffsetTable(body), [0, 1, 2, 3])
  assert.equal(offsetAt(buildOffsetTable(body), 2), 2)
  assert.equal(codepointLength(body), 3)
})

test('buildOffsetTable emoji 之后的偏移多算一个码元', () => {
  const body = '🌟ab'
  const table = buildOffsetTable(body)
  assert.deepEqual(table, [0, 2, 3, 4])
  assert.equal(offsetAt(table, 1), 2)
  assert.equal(offsetAt(table, 2), 3)
  assert.equal(offsetAt(table, 3), 4)
  assert.equal(codepointLength(body), 3)
})

test('offsetAt emoji 自身的起止落在码点边界上', () => {
  const body = 'a🌟b'
  const table = buildOffsetTable(body)
  assert.equal(offsetAt(table, 1), 1)
  assert.equal(offsetAt(table, 2), 3)
  assert.equal(body.slice(offsetAt(table, 1), offsetAt(table, 2)), '🌟')
})

test('offsetAt 越界与非法值钳制到正文两端', () => {
  const table = buildOffsetTable('🌟a')
  assert.equal(offsetAt(table, -3), 0)
  assert.equal(offsetAt(table, 0), 0)
  assert.equal(offsetAt(table, 99), 3)
  assert.equal(offsetAt(table, Number.POSITIVE_INFINITY), 3)
  assert.equal(offsetAt(table, Number.NaN), 0)
})

test('toRenderOffsets 换算两侧坐标且不修改入参', () => {
  const bodies = { reference: '标题正文', input: '🌟标题正文' }
  const ranges = [
    { record_id: 'r1', side: 'input', seq: 0, start: 0, end: 4 },
    { record_id: 'r1', side: 'reference', seq: 0, start: 0, end: 3 },
  ]
  const alignment = [
    {
      ord: 0,
      kind: 'same',
      ref_start: 0,
      ref_end: 3,
      ref_position: null,
      inp_start: 0,
      inp_end: 4,
      inp_position: null,
    },
    {
      ord: 1,
      kind: 'added',
      ref_start: null,
      ref_end: null,
      ref_position: 3,
      inp_start: 3,
      inp_end: 4,
      inp_position: null,
    },
  ]

  const converted = toRenderOffsets(ranges, alignment, bodies)

  assert.notEqual(converted.ranges, ranges)
  assert.notEqual(converted.ranges[0], ranges[0])
  assert.notEqual(converted.alignment, alignment)
  assert.notEqual(converted.alignment[0], alignment[0])

  assert.deepEqual(
    converted.ranges.map((row) => [row.start, row.end]),
    [
      [0, 5],
      [0, 3],
    ],
  )
  assert.deepEqual(converted.alignment[0], {
    ord: 0,
    kind: 'same',
    ref_start: 0,
    ref_end: 3,
    ref_position: null,
    inp_start: 0,
    inp_end: 5,
    inp_position: null,
  })
  assert.deepEqual(converted.alignment[1], {
    ord: 1,
    kind: 'added',
    ref_start: null,
    ref_end: null,
    ref_position: 3,
    inp_start: 4,
    inp_end: 5,
    inp_position: null,
  })

  // 入参保持原样，空值不被改写
  assert.equal(ranges[0].end, 4)
  assert.equal(alignment[0].inp_end, 4)
  assert.equal(alignment[1].ref_start, null)
})

test('emoji 之后的文本区间摘要恰好是整句', () => {
  const input = '导语🌟最近改版了，记得设为星标哦。\n'
  const target = '记得设为星标哦。'
  const scope = codepointRange(input, target)
  const ranges = [{ record_id: 'r1', side: 'input', seq: 0, start: scope.start, end: scope.end }]
  const record = { record_id: 'r1', ord: 0, change_kind: 'added', content_type: 'text' }

  const converted = toRenderOffsets(ranges, [], { reference: '', input })
  const views = buildRecordViews([record], converted.ranges, { reference: '', input })
  assert.equal(views[0].input.text, target)

  // 未换算时区间整体错位，尾巴少一个字
  const rawViews = buildRecordViews([record], ranges, { reference: '', input })
  assert.notEqual(rawViews[0].input.text, target)
})

test('emoji 之后的整段图片区间通过安全判据', () => {
  const image = '![图片](https://example.com/a.png)'
  const body = `导语🌟说明。\n\n${image}\n\n结尾。\n`
  const scope = codepointRange(body, image)
  const ranges = [{ record_id: 'r60', side: 'input', seq: 0, start: scope.start, end: scope.end }]

  const converted = toRenderOffsets(ranges, [], { reference: '', input: body })
  const row = converted.ranges[0]
  assert.equal(unsafeReason(body, row.start, row.end), null)
  assert.equal(body.slice(row.start, row.end), image)

  // 未换算时区间起点落到前导换行，被安全判据整条跳过
  assert.match(unsafeReason(body, scope.start, scope.end) || '', /换行/)
})

test('emoji 之后的换算坐标与 lexBlocks 一致且对齐不降级', () => {
  const reference = '导语说明\n\n结尾·END\n'
  const input = '导语🌟说明\n\n结尾·END\n'
  const refSecond = codepointRange(reference, '结尾·END')
  const inpSecond = codepointRange(input, '结尾·END')

  const alignment = [
    {
      ord: 0,
      kind: 'same',
      ref_start: 0,
      ref_end: refSecond.start,
      ref_position: null,
      inp_start: 0,
      inp_end: inpSecond.start,
      inp_position: null,
    },
    {
      ord: 1,
      kind: 'same',
      ref_start: refSecond.start,
      ref_end: codepointLength(reference),
      ref_position: null,
      inp_start: inpSecond.start,
      inp_end: codepointLength(input),
      inp_position: null,
    },
  ]

  const converted = toRenderOffsets([], alignment, { reference, input })
  const refBlocks = lexBlocks(reference)
  const inpBlocks = lexBlocks(input)
  assert.equal(refBlocks.length, 2)
  assert.equal(inpBlocks.length, 2)

  // 第二段的换算起点必须与 marked 切出的块起点逐位相同
  assert.equal(converted.alignment[1].ref_start, refBlocks[1].start)
  assert.equal(converted.alignment[1].inp_start, inpBlocks[1].start)

  const layout = planLayout({
    refBlocks,
    inpBlocks,
    refOk: true,
    inpOk: true,
    alignment: alignmentEntries(converted.alignment),
  })
  assert.equal(layout.reason, '')
  assert.deepEqual(layout.rows, [
    { reference: 0, input: 0 },
    { reference: 1, input: 1 },
  ])
})
