/**
 * 差异坐标的单位换算：码点偏移 → UTF-16 偏移。
 *
 * 详情接口按契约以 Unicode 码点给出坐标，而浏览器的字符串下标、`slice`
 * 与 `marked` 的 offset 全是 UTF-16 码元。正文一旦出现 emoji 等增补平面
 * 字符，两者就会错开。换算是恒等行为之外的第一道处理：这里换算完成后，
 * 下游 `diff/*.js` 只认 JS 字符串下标，不再关心坐标来源的单位。
 *
 * `objects` 表同样带坐标，但详情页目前不消费，未纳入换算；将来若前端
 * 用到它，须一并在此处理。
 */

/**
 * 构造码点偏移到 UTF-16 偏移的映射表。
 *
 * 表长 = 码点数 + 1，第 k 项是第 k 个码点在正文里的 UTF-16 下标，末项是
 * 正文字符串长度。按 `for...of` 逐码点推进，不配对代理项按单码元计，映射
 * 与 `slice` / `marked` 的行为保持一致。
 *
 * @param {string} body 正文
 * @returns {number[]}
 */
export function buildOffsetTable(body) {
  const source = body || ''
  const table = []
  let offset = 0
  for (const char of source) {
    table.push(offset)
    offset += char.length
  }
  table.push(offset)
  return table
}

/**
 * 按码点计数正文长度，与差异坐标的取值域对齐。
 *
 * @param {string} body 正文
 * @returns {number}
 */
export function codepointLength(body) {
  return buildOffsetTable(body).length - 1
}

/**
 * 把码点偏移换算成 UTF-16 偏移；越界与非法值钳制到正文长度区间内。
 *
 * @param {number[]} table `buildOffsetTable` 的结果
 * @param {number} offset 码点偏移
 * @returns {number}
 */
export function offsetAt(table, offset) {
  const last = table.length - 1
  const index = Math.trunc(Number(offset))
  if (Number.isNaN(index) || index <= 0) return table[0]
  if (index >= last) return table[last]
  return table[index]
}

function convertOffset(table, value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value
  return table ? offsetAt(table, value) : value
}

/**
 * 把载荷里的码点坐标一次性换成渲染用的 UTF-16 偏移。
 *
 * 覆盖 `ranges` 的 `start` / `end` 与 `alignment` 的
 * `ref_start` / `ref_end` / `ref_position` /
 * `inp_start` / `inp_end` / `inp_position`；空值与非数值原样保留。
 * 返回新数组与新对象，不修改入参。
 *
 * @param {Array} ranges 接口返回的区间行（扁平）
 * @param {Array} alignment 接口返回的对齐行（扁平）
 * @param {{reference:string, input:string}} bodies 两侧正文
 * @returns {{ranges: Array, alignment: Array}}
 */
export function toRenderOffsets(ranges, alignment, bodies) {
  const tables = {
    reference: buildOffsetTable(bodies?.reference || ''),
    input: buildOffsetTable(bodies?.input || ''),
  }

  const nextRanges = (ranges || []).map((row) => {
    const table = tables[String(row.side || '')] || null
    return {
      ...row,
      start: convertOffset(table, row.start),
      end: convertOffset(table, row.end),
    }
  })

  const nextAlignment = (alignment || []).map((row) => {
    const refTable = tables.reference
    const inpTable = tables.input
    return {
      ...row,
      ref_start: convertOffset(refTable, row.ref_start),
      ref_end: convertOffset(refTable, row.ref_end),
      ref_position: convertOffset(refTable, row.ref_position),
      inp_start: convertOffset(inpTable, row.inp_start),
      inp_end: convertOffset(inpTable, row.inp_end),
      inp_position: convertOffset(inpTable, row.inp_position),
    }
  })

  return { ranges: nextRanges, alignment: nextAlignment }
}
