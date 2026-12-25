/**
 * 形态验收用的本地 stub：把 `src/diff/fixtures` 里的样本按真实接口形状暴露出来。
 *
 * 用途：列表/详情页的三种结构形态（单侧行、一条记录多行、跨行连线）在真实 dev 库里
 * 没有样本，用这些 fixture 起一个假后端即可在浏览器里验收：
 *
 *   node scripts/preview-stub.mjs
 *   $env:BACKEND_ORIGIN='http://127.0.0.1:8003'; pnpm dev
 *
 * 只实现验收需要的两个读接口：`GET /match-results` 与 `GET /match-results/{id}/preview`。
 *
 * 列表按真实契约取数：只认 `pageNum`（从 0 起）与 `pageSize`，响应为 `{total, rows}`，
 * 旧 `skip`/`limit` 与后端一样被忽略。默认只出 3 条样本，需要翻页时用
 *
 *   $env:STUB_TOTAL_ROWS='12'; node scripts/preview-stub.mjs
 *
 * 让样本循环补齐行数。
 */

import fs from 'node:fs'
import http from 'node:http'

const PORT = Number(process.env.STUB_PORT) || 8003

const FIXTURES = [
  { id: '9001', file: 'asymmetric-2to1.json' },
  { id: '9002', file: 'multi-row-record.json' },
  { id: '9003', file: 'cross-row-order-swap.json' },
]

const read = (file) => JSON.parse(fs.readFileSync(new URL(`../src/diff/fixtures/${file}`, import.meta.url), 'utf8'))

const pages = new Map(FIXTURES.map(({ id, file }) => [id, read(file)]))
// 保留一份只读样本：列表循环行会把 pages 里的原样本 id 覆盖（如 index=1 时 9002 + 1 = 9003），
// 若直接从 pages 取数，后续 fixture 会拿到被覆盖成别的样本的 page。
const sources = new Map(pages)

// 设 STUB_SPEECH=1 时给前三条记录注入言论/非正文样本，用于验收新类别展示；缺省不改样本
const SPEECH_SAMPLES = [
  { non_body_type: 'other', speech: 'risky', speech_reason: '含诱导分享话术' },
  { non_body_type: 'other', speech: 'unclear', speech_reason: '图片无法看清' },
  { non_body_type: 'other', speech: 'safe', speech_reason: '' },
]
const decorate = (record, index) =>
  process.env.STUB_SPEECH === '1' && SPEECH_SAMPLES[index]
    ? { ...record, ...SPEECH_SAMPLES[index] }
    : record

// 设 STUB_NON_BODY_ONLY=1 时：首行（匹配成功、已完成）的记录全部改标为非正文，
// 第二行的记录置空，分别用于验收「正文一致」与「完全一致」；缺省不改样本。
// 计数态需另看后续行，故验收三种一致/差异形态时配合 STUB_TOTAL_ROWS>=4。
const NON_BODY_ONLY = process.env.STUB_NON_BODY_ONLY === '1'

const TOTAL_ROWS = Math.max(FIXTURES.length, Number(process.env.STUB_TOTAL_ROWS) || FIXTURES.length)

// 列表行按真实接口的条目形状拼：记录只带变化方向，够 `changeSummary` 出计数。
// 超出样本数量的行循环复用样本，并各自获得唯一 id，让分页与详情跳转能一起验收。
// 时间按三种形态循环：发布早于审核完成（出标记）、晚于审核完成（不出标记）、
// 内部稿件缺失（不出标记）。
// 公众号名直接取各 fixture 顶层的 `biz_scope`：三份样本分别为有值、超长与空串。
const rows = Array.from({ length: TOTAL_ROWS }, (_, index) => {
  const fixture = FIXTURES[index % FIXTURES.length]
  const page = sources.get(fixture.id)
  const id = String(Number(fixture.id) + index)
  pages.set(id, page)
  const mode = index % 3

  return {
    id,
    matched: mode === 2 ? 0 : 1,
    status: 'completed',
    coordinate_version: page.article.coordinate_version,
    biz_scope: page.biz_scope,
    created_at: `2026-11-23T10:${String(index).padStart(2, '0')}:00`,
    reference:
      mode === 2
        ? null
        : {
            id: `ref-${id}`,
            title: page.article.reference_title,
            source_complete_time: '2026-11-23T10:00:00',
          },
    input: {
      id: `inp-${id}`,
      business_id: `https://example.com/${id}`,
      title: page.article.input_title,
      source_post_time: mode === 1 ? '2026-11-23T12:00:00' : '2026-11-23T09:00:00',
    },
    records:
      mode === 2 || (NON_BODY_ONLY && index === 1)
        ? []
        : page.records.map((record, recordIndex) => {
            const decorated = { ...decorate(record, recordIndex), change_kind: record.change_kind }
            if (!NON_BODY_ONLY || index !== 0) return decorated
            return { ...decorated, non_body_type: 'other', speech: 'safe', speech_reason: '' }
          }),
  }
})

const envelope = (data) => JSON.stringify({ code: 200, msg: 'ok', data })

const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  response.setHeader('Content-Type', 'application/json; charset=utf-8')

  const preview = url.pathname.match(/^\/match-results\/([^/]+)\/preview$/)
  if (preview) {
    const page = pages.get(preview[1])
    if (!page) {
      response.statusCode = 404
      response.end(JSON.stringify({ code: 404, msg: 'not found', data: null }))
      return
    }
    response.end(envelope({ ...page, records: page.records.map(decorate) }))
    return
  }

  if (url.pathname === '/match-results') {
    const pageNum = Math.max(0, Math.floor(Number(url.searchParams.get('pageNum')) || 0))
    const pageSize = Math.min(
      200,
      Math.max(1, Math.floor(Number(url.searchParams.get('pageSize')) || 20)),
    )
    const matched = url.searchParams.get('matched')
    const filtered = matched === null || matched === ''
      ? rows
      : rows.filter((row) => String(row.matched) === matched)
    const start = pageNum * pageSize

    response.end(envelope({ total: filtered.length, rows: filtered.slice(start, start + pageSize) }))
    return
  }

  response.statusCode = 404
  response.end(JSON.stringify({ code: 404, msg: 'not found', data: null }))
})

server.listen(PORT, '127.0.0.1', () => console.log(`stub ready on http://127.0.0.1:${PORT}`))
