import assert from 'node:assert/strict'
import test, { afterEach } from 'node:test'

import { AxiosError } from 'axios'

import { http, NotFoundError } from './http.js'
import {
  BIZ_NAME_MAX_LENGTH,
  BIZ_SCOPE_MAX_LENGTH,
  BIZ_TYPE_MAX_LENGTH,
  buildListParams,
  DEFAULT_LIMIT,
  formatDuration,
  getTaskLog,
  hasSnapshotData,
  JOB_TYPE_MAX_LENGTH,
  listRunBizNameOptions,
  listRunBizScopeOptions,
  listRunBizTypeOptions,
  listRunJobTypes,
  listTaskLogs,
  MAX_LIMIT,
  normalizeBizName,
  normalizeBizScope,
  normalizeBizType,
  normalizeJobType,
  normalizeStatus,
  pageToPageNum,
  runSummaryItems,
  statusLabel,
  triggerLabel,
} from './taskLogs.js'

test('normalizeStatus 只接受四态枚举，其余回落为空串', () => {
  for (const value of ['pending', 'processing', 'completed', 'failed']) {
    assert.equal(normalizeStatus(value), value)
  }
  assert.equal(normalizeStatus('  failed  '), 'failed')
  assert.equal(normalizeStatus('unknown'), '')
  assert.equal(normalizeStatus(''), '')
  assert.equal(normalizeStatus(null), '')
  assert.equal(normalizeStatus(undefined), '')
  assert.equal(normalizeStatus(1), '')
})

test('四个业务维度归一化：去首尾空白并截断到各自上限', () => {
  assert.equal(normalizeJobType(' article_diff '), 'article_diff')
  assert.equal(normalizeBizScope(' 账号A '), '账号A')
  assert.equal(normalizeBizType(undefined), '')
  assert.equal(normalizeBizName(123), '123')

  assert.equal(normalizeJobType('x'.repeat(JOB_TYPE_MAX_LENGTH + 10)).length, JOB_TYPE_MAX_LENGTH)
  assert.equal(normalizeBizScope('x'.repeat(BIZ_SCOPE_MAX_LENGTH + 10)).length, BIZ_SCOPE_MAX_LENGTH)
  assert.equal(normalizeBizType('x'.repeat(BIZ_TYPE_MAX_LENGTH + 10)).length, BIZ_TYPE_MAX_LENGTH)
  assert.equal(normalizeBizName('x'.repeat(BIZ_NAME_MAX_LENGTH + 10)).length, BIZ_NAME_MAX_LENGTH)
})

test('pageToPageNum 从 1 起换算成 0 起并夹紧非法值', () => {
  assert.equal(pageToPageNum(1), 0)
  assert.equal(pageToPageNum(3), 2)
  assert.equal(pageToPageNum(0), 0)
  assert.equal(pageToPageNum(-5), 0)
  assert.equal(pageToPageNum(undefined), 0)
})

test('buildListParams 缺省省略全部过滤参数、pageSize 夹到 1..200', () => {
  assert.deepEqual(buildListParams({}), { pageNum: 0, pageSize: DEFAULT_LIMIT })
  assert.deepEqual(buildListParams({ pageNum: -3, pageSize: -5 }), {
    pageNum: 0,
    pageSize: 1,
  })
  assert.deepEqual(buildListParams({ pageSize: 0 }), { pageNum: 0, pageSize: DEFAULT_LIMIT })
  assert.deepEqual(buildListParams({ pageSize: MAX_LIMIT + 50 }), {
    pageNum: 0,
    pageSize: MAX_LIMIT,
  })
})

test('buildListParams 五个过滤条件齐全时全部进查询串', () => {
  assert.deepEqual(
    buildListParams({
      pageNum: 2,
      pageSize: 50,
      status: ' failed ',
      jobType: ' article_diff ',
      bizScope: ' 账号A ',
      bizType: ' 平台B ',
      bizName: ' 品牌C ',
    }),
    {
      pageNum: 2,
      pageSize: 50,
      status: 'failed',
      job_type: 'article_diff',
      biz_scope: '账号A',
      biz_type: '平台B',
      biz_name: '品牌C',
    },
  )
})

test('buildListParams 空白与非法状态一律省略', () => {
  assert.deepEqual(
    buildListParams({
      status: 'done',
      jobType: '   ',
      bizScope: '',
      bizType: null,
      bizName: undefined,
    }),
    { pageNum: 0, pageSize: DEFAULT_LIMIT },
  )
})

test('statusLabel 与 triggerLabel 已知取值给中文、未知回退原值、空值为空串', () => {
  assert.equal(statusLabel('pending'), '待执行')
  assert.equal(statusLabel('processing'), '执行中')
  assert.equal(statusLabel('completed'), '已完成')
  assert.equal(statusLabel('failed'), '失败')
  assert.equal(statusLabel('legacy'), 'legacy')
  assert.equal(statusLabel(''), '')
  assert.equal(statusLabel(null), '')

  assert.equal(triggerLabel('manual'), '手动')
  assert.equal(triggerLabel('schedule'), '定时')
  assert.equal(triggerLabel('cron'), 'cron')
  assert.equal(triggerLabel(undefined), '')
})

test('formatDuration 按最多两级单位派生可读时长', () => {
  assert.equal(formatDuration('2026-12-25T12:25:18', '2026-12-25T12:29:00'), '3 分 42 秒')
  assert.equal(formatDuration('2026-12-25T12:00:00', '2026-12-25T12:00:42'), '42 秒')
  assert.equal(formatDuration('2026-12-25T12:00:00', '2026-12-25T12:02:00'), '2 分')
  assert.equal(formatDuration('2026-12-25T12:00:00', '2026-12-25T12:59:59'), '59 分 59 秒')
  assert.equal(formatDuration('2026-12-25T12:00:00', '2026-12-25T15:00:00'), '3 小时')
  assert.equal(formatDuration('2026-12-25T12:00:00', '2026-12-25T15:03:00'), '3 小时 3 分')
  assert.equal(formatDuration('2026-12-25T12:00:00', '2026-12-26T12:00:00'), '1 天')
  assert.equal(formatDuration('2026-12-25T12:00:00', '2026-12-26T14:30:00'), '1 天 2 小时')
})

test('formatDuration 处理零时长、不足 1 秒与无效输入', () => {
  assert.equal(formatDuration('2026-12-25T12:00:00', '2026-12-25T12:00:00'), '0 秒')
  assert.equal(formatDuration('2026-12-25T12:00:00.000', '2026-12-25T12:00:00.500'), '不到 1 秒')
  assert.equal(formatDuration(null, '2026-12-25T12:00:00'), '')
  assert.equal(formatDuration('2026-12-25T12:00:00', null), '')
  assert.equal(formatDuration(undefined, undefined), '')
  assert.equal(formatDuration('', ''), '')
  assert.equal(formatDuration('not-a-date', '2026-12-25T12:00:00'), '')
  assert.equal(formatDuration('2026-12-25T12:00:00', 'not-a-date'), '')
  assert.equal(formatDuration('2026-12-25T12:10:00', '2026-12-25T12:00:00'), '')
})

test('runSummaryItems 按四类固定顺序只返回有数据的项', () => {
  assert.deepEqual(
    runSummaryItems({
      analysis_issues: { errors: ['e1', 'e2'], warnings: ['w1'] },
      persist_rejections: { total: 3, items: [] },
      error: 'boom',
    }),
    [
      { key: 'analysis_errors', label: '分析错误（2）', count: 2 },
      { key: 'analysis_warnings', label: '分析警告（1）', count: 1 },
      { key: 'persist_failures', label: '存储失败（3）', count: 3 },
      { key: 'run_failed', label: '运行失败' },
    ],
  )
})

test('runSummaryItems 只收录有数据的项，计数为 0 或空白不展示', () => {
  assert.deepEqual(
    runSummaryItems({
      analysis_issues: { errors: [], warnings: ['w1'] },
      persist_rejections: { total: 0 },
      error: '   ',
    }),
    [{ key: 'analysis_warnings', label: '分析警告（1）', count: 1 }],
  )
  assert.deepEqual(
    runSummaryItems({ persist_rejections: { total: 2 }, error: 'failed\nline2' }),
    [
      { key: 'persist_failures', label: '存储失败（2）', count: 2 },
      { key: 'run_failed', label: '运行失败' },
    ],
  )
})

test('runSummaryItems 对空值、缺失与非对象容错为空数组', () => {
  assert.deepEqual(runSummaryItems(null), [])
  assert.deepEqual(runSummaryItems(undefined), [])
  assert.deepEqual(runSummaryItems({}), [])
  assert.deepEqual(
    runSummaryItems({
      analysis_issues: null,
      persist_rejections: 'bad',
      error: '   ',
    }),
    [],
  )
  assert.deepEqual(
    runSummaryItems({
      analysis_issues: { errors: 'not-array', warnings: null },
      persist_rejections: { total: -1 },
      error: { message: 'x' },
    }),
    [],
  )
  assert.deepEqual(
    runSummaryItems({ persist_rejections: { total: 'NaN' } }),
    [],
  )
})

test('hasSnapshotData 任一键有值即为有数据', () => {
  assert.equal(hasSnapshotData({ params: { biz: 'A' } }), true)
  assert.equal(hasSnapshotData({ params: {}, cron: '0 9 * * *' }), true)
  assert.equal(hasSnapshotData({ params: {}, cron: null, origin: 'local' }), true)
  assert.equal(hasSnapshotData({ target_date: '2026-12-25' }), true)
  assert.equal(hasSnapshotData({ params: { nested: { value: 0 } } }), true)
})

test('hasSnapshotData 对缺失、空对象与全空值对象返回 false', () => {
  assert.equal(hasSnapshotData(null), false)
  assert.equal(hasSnapshotData(undefined), false)
  assert.equal(hasSnapshotData({}), false)
  assert.equal(hasSnapshotData([]), false)
  assert.equal(hasSnapshotData('text'), false)
  assert.equal(hasSnapshotData({ params: {}, cron: null, schedule_name: '' }), false)
  assert.equal(hasSnapshotData({ params: { a: null, b: '  ', c: [], d: {} } }), false)
})

/** 记录请求的假适配器：把 axios 最终交给传输层的 config 收起来，统一回 `{code:200}` 信封。 */
const recording = (payload) => {
  const calls = []
  const adapter = async (config) => {
    calls.push(config)
    return { data: { code: 200, msg: 'success', data: payload }, status: 200, statusText: 'OK', headers: {}, config }
  }
  adapter.calls = calls
  return adapter
}

let restore = null

/** 替换单例适配器，`afterEach` 负责还原，避免用例顺序耦合。 */
const use = (adapter) => {
  const previous = http.defaults.adapter
  http.defaults.adapter = adapter
  restore = () => {
    http.defaults.adapter = previous
  }
}

afterEach(() => {
  restore?.()
  restore = null
})

test('listTaskLogs 分页取数并解析 {total, rows}', async () => {
  const adapter = recording({
    total: 2,
    rows: [{ id: 7, status: 'completed', trigger: 'schedule', job_type: 'article_diff' }],
  })
  use(adapter)

  const page = await listTaskLogs({ page: 2, size: 50, status: 'failed' })
  assert.equal(page.total, 2)
  assert.equal(page.rows.length, 1)
  assert.equal(page.rows[0].id, 7)

  const call = adapter.calls[0]
  assert.equal(call.url, '/diff-runs')
  assert.equal(call.method, 'get')
  assert.deepEqual(call.params, { pageNum: 1, pageSize: 50, status: 'failed' })
})

test('listTaskLogs 缺省参数不带任何过滤条件', async () => {
  const adapter = recording({ total: 0, rows: [] })
  use(adapter)

  const page = await listTaskLogs({})
  assert.deepEqual(page, { total: 0, rows: [] })
  assert.deepEqual(adapter.calls[0].params, { pageNum: 0, pageSize: DEFAULT_LIMIT })
})

test('listTaskLogs 响应缺字段时回落为空页', async () => {
  use(recording(null))
  assert.deepEqual(await listTaskLogs({}), { total: 0, rows: [] })
})

test('getTaskLog 走运行详情路径', async () => {
  const adapter = recording({ id: 12, status: 'completed', counts: {} })
  use(adapter)

  const detail = await getTaskLog(12)
  assert.equal(detail.id, 12)
  assert.equal(adapter.calls[0].url, '/diff-runs/12')
  assert.equal(adapter.calls[0].method, 'get')
})

test('getTaskLog 把 404 归一出 NotFoundError', async () => {
  use(async (config) => {
    const response = { data: { code: 404, msg: 'DiffRun not found' }, status: 404, statusText: 'ERR', headers: {}, config }
    throw new AxiosError('Request failed with status code 404', 'ERR_BAD_RESPONSE', config, null, response)
  })

  await assert.rejects(
    () => getTaskLog(99),
    (error) => {
      assert.ok(error instanceof NotFoundError)
      assert.equal(error.message, 'DiffRun not found')
      return true
    },
  )
})

test('listRunJobTypes 请求 GET /diff-run-options/job-types 并返回数组', async () => {
  const adapter = recording([{ value: 'article_diff', label: '微信公众号文章对比' }])
  use(adapter)

  const items = await listRunJobTypes()
  assert.deepEqual(items, [{ value: 'article_diff', label: '微信公众号文章对比' }])
  assert.equal(adapter.calls[0].url, '/diff-run-options/job-types')
  assert.equal(adapter.calls[0].params, undefined)
})

test('三级业务选项各自走对应端点，并按 job_type 收窄', async () => {
  const adapter = recording([{ value: 'id-1', label: '账号A' }])
  use(adapter)

  await listRunBizScopeOptions('article_diff')
  await listRunBizTypeOptions('article_diff')
  await listRunBizNameOptions('  ')

  assert.equal(adapter.calls[0].url, '/diff-run-options/biz-scopes')
  assert.deepEqual(adapter.calls[0].params, { job_type: 'article_diff' })
  assert.equal(adapter.calls[1].url, '/diff-run-options/biz-types')
  assert.deepEqual(adapter.calls[1].params, { job_type: 'article_diff' })
  assert.equal(adapter.calls[2].url, '/diff-run-options/biz-names')
  assert.equal(adapter.calls[2].params, undefined)
})

test('选项接口响应非数组时回落为空数组', async () => {
  use(recording({ unexpected: true }))
  assert.deepEqual(await listRunBizScopeOptions(''), [])
})
