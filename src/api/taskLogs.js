/**
 * 任务日志（运行记录）相关接口。
 *
 * 列表按服务端分页与过滤（状态、任务类型、三级业务名称五项纯逻辑与叠加），
 * 详情按运行编号取完整记录。`/diff-run-options/*` 的选项取自运行记录本身，
 * 含已下线但仍有历史运行的类型与名称。
 */

import { http } from './http.js'

/** 后端对列表 `pageSize` 的硬上限（`MAX_DIFF_RUN_LOG_LIMIT`）。 */
export const MAX_LIMIT = 200

/** 列表默认每页条数，与后端缺省一致。 */
export const DEFAULT_LIMIT = 20

/** 后端约定的运行状态四态取值（顺序与枚举一致）。 */
export const STATUS_VALUES = ['pending', 'processing', 'completed', 'failed']

/** 运行状态 → 展示名（按运行语义，不是结论页的「核查」叫法）。 */
export const STATUS_LABELS = {
  pending: '待执行',
  processing: '执行中',
  completed: '已完成',
  failed: '失败',
}

/** 触发方式 → 展示名。 */
export const TRIGGER_LABELS = {
  manual: '手动',
  schedule: '定时',
}

/** 后端对 `job_type` 的硬上限（`max_length=32`）。 */
export const JOB_TYPE_MAX_LENGTH = 32

/** 后端对 `biz_scope` 的硬上限（`max_length=128`）。 */
export const BIZ_SCOPE_MAX_LENGTH = 128

/** 后端对 `biz_type` 的硬上限（`max_length=128`）。 */
export const BIZ_TYPE_MAX_LENGTH = 128

/** 后端对 `biz_name` 的硬上限（`max_length=255`）。 */
export const BIZ_NAME_MAX_LENGTH = 255

/**
 * 过滤维度取值归一化：去首尾空白并按上限截断，空串表示「全部」。
 *
 * 地址可能绕过下拉与输入框的长度限制，超长取值必须在请求前截断，否则
 * 请求会被后端拒绝。
 *
 * @param {unknown} value
 * @param {number} maxLength
 * @returns {string}
 */
function normalizeDimension(value, maxLength) {
  if (value === null || value === undefined) return ''
  return String(value).trim().slice(0, maxLength)
}

/**
 * 任务类型归一化。
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeJobType(value) {
  return normalizeDimension(value, JOB_TYPE_MAX_LENGTH)
}

/**
 * 账号（一级业务名称）归一化。
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeBizScope(value) {
  return normalizeDimension(value, BIZ_SCOPE_MAX_LENGTH)
}

/**
 * 二级业务名称归一化。
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeBizType(value) {
  return normalizeDimension(value, BIZ_TYPE_MAX_LENGTH)
}

/**
 * 三级业务名称归一化。
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeBizName(value) {
  return normalizeDimension(value, BIZ_NAME_MAX_LENGTH)
}

/**
 * 运行状态归一化：只接受四态枚举，其余取值（含空白）一律回落为空串。
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeStatus(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  return STATUS_VALUES.includes(text) ? text : ''
}

/**
 * 页码换算成后端从 0 起的 `pageNum`。
 *
 * @param {number} page 从 1 开始
 * @returns {number}
 */
export function pageToPageNum(page) {
  const safePage = Math.max(1, Math.floor(Number(page) || 1))
  return safePage - 1
}

/**
 * 拼装列表查询参数；序列化交给 axios。
 *
 * 五个过滤条件归一化后为空表示「全部」，一律省略：axios 只丢
 * `null` / `undefined`，空串会被发出去并被后端当作非法取值。
 *
 * @param {{pageNum?:number, pageSize?:number, status?:string|null, jobType?:string|null,
 *          bizScope?:string|null, bizType?:string|null, bizName?:string|null}} [params]
 * @returns {{pageNum:number, pageSize:number, status?:string, job_type?:string,
 *          biz_scope?:string, biz_type?:string, biz_name?:string}}
 */
export function buildListParams(params = {}) {
  const pageNum = Math.max(0, Math.floor(Number(params.pageNum) || 0))
  const pageSize = Math.min(
    MAX_LIMIT,
    Math.max(1, Math.floor(Number(params.pageSize) || DEFAULT_LIMIT)),
  )
  const query = { pageNum, pageSize }

  const status = normalizeStatus(params.status)
  if (status) query.status = status

  const jobType = normalizeJobType(params.jobType)
  if (jobType) query.job_type = jobType

  const bizScope = normalizeBizScope(params.bizScope)
  if (bizScope) query.biz_scope = bizScope

  const bizType = normalizeBizType(params.bizType)
  if (bizType) query.biz_type = bizType

  const bizName = normalizeBizName(params.bizName)
  if (bizName) query.biz_name = bizName

  return query
}

/**
 * 运行状态的中文展示名；未知取值回退原始值。
 *
 * @param {unknown} value
 * @returns {string}
 */
export function statusLabel(value) {
  const key = typeof value === 'string' ? value.trim() : ''
  if (!key) return ''
  return STATUS_LABELS[key] || key
}

/**
 * 触发方式的中文展示名；未知取值回退原始值。
 *
 * @param {unknown} value
 * @returns {string}
 */
export function triggerLabel(value) {
  const key = typeof value === 'string' ? value.trim() : ''
  if (!key) return ''
  return TRIGGER_LABELS[key] || key
}

/**
 * 列表「运行概要」列的摘要项。
 *
 * 按「分析错误 → 分析警告 → 存储失败 → 运行失败」固定顺序返回有数据的项：
 * - 分析错误（n）：`analysis_issues.errors` 为非空数组，`n` 为数组长度；
 * - 分析警告（n）：`analysis_issues.warnings` 为非空数组，`n` 为数组长度；
 * - 存储失败（n）：`persist_rejections.total` 为有限正数，`n` 为该总数；
 * - 运行失败：`error` 去空白后非空，不带计数。
 *
 * 列表行返回的是原始 JSON 列，`null`、缺失或非对象一律按空处理，不抛错。
 *
 * @param {object|null|undefined} record 列表行
 * @returns {Array<{key:string, label:string, count?:number}>}
 */
export function runSummaryItems(record) {
  const row = record && typeof record === 'object' ? record : {}
  const issues =
    row.analysis_issues && typeof row.analysis_issues === 'object' ? row.analysis_issues : {}
  const rejections =
    row.persist_rejections && typeof row.persist_rejections === 'object'
      ? row.persist_rejections
      : {}

  const errors = Array.isArray(issues.errors) ? issues.errors : []
  const warnings = Array.isArray(issues.warnings) ? issues.warnings : []
  const rejectedTotal = Number(rejections.total)
  const errorText = typeof row.error === 'string' ? row.error.trim() : ''

  const items = []
  if (errors.length > 0) {
    items.push({
      key: 'analysis_errors',
      label: `分析错误（${errors.length}）`,
      count: errors.length,
    })
  }
  if (warnings.length > 0) {
    items.push({
      key: 'analysis_warnings',
      label: `分析警告（${warnings.length}）`,
      count: warnings.length,
    })
  }
  if (Number.isFinite(rejectedTotal) && rejectedTotal > 0) {
    items.push({
      key: 'persist_failures',
      label: `存储失败（${rejectedTotal}）`,
      count: rejectedTotal,
    })
  }
  if (errorText) {
    items.push({ key: 'run_failed', label: '运行失败' })
  }
  return items
}

/**
 * 判断单个取值是否有内容。
 *
 * `null` / `undefined`、空白字符串、空数组、递归后无有效值的对象视为空；
 * 有限数字（含 0）、布尔值与非空数组视为有值。
 *
 * @param {unknown} value
 * @returns {boolean}
 */
function hasMeaningfulValue(value) {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return value.trim() !== ''
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'boolean') return true
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.values(value).some(hasMeaningfulValue)
  return false
}

/**
 * 参数快照是否有可展示的数据：对象存在且任意键有值。
 *
 * `{ params: {}, cron: null }` 这类所有键都为空值的快照视为无数据；
 * 包含 `origin`、`thread_id` 等任意有值键的快照视为有数据。
 *
 * @param {unknown} snapshot
 * @returns {boolean}
 */
export function hasSnapshotData(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return false
  return hasMeaningfulValue(snapshot)
}

/**
 * 解析时间取值为毫秒时间戳；缺失或无法解析返回 null。
 *
 * @param {unknown} value
 * @returns {number|null}
 */
function parseTimestamp(value) {
  if (value === null || value === undefined || value === '') return null
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : null
}

/**
 * 由开始与结束时间派生可读中文运行时长（最多两级单位）。
 *
 * 口径：不足 1 分钟为「N 秒」（正时长不足 1 秒为「不到 1 秒」、恰好 0 为「0 秒」），
 * 不足 1 小时为「N 分 N 秒」，不足 1 天为「N 小时 N 分」，其余为「N 天 N 小时」，
 * 低一级为 0 时省略。任一时间缺失/无法解析，或结束早于开始（异常数据）
 * 一律返回空串，由调用方回退占位「—」。
 *
 * @param {unknown} startedAt
 * @param {unknown} finishedAt
 * @returns {string}
 */
export function formatDuration(startedAt, finishedAt) {
  const start = parseTimestamp(startedAt)
  const end = parseTimestamp(finishedAt)
  if (start === null || end === null || end < start) return ''

  const totalMs = end - start
  const totalSeconds = Math.floor(totalMs / 1000)
  if (totalMs > 0 && totalSeconds === 0) return '不到 1 秒'

  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (days > 0) return hours > 0 ? `${days} 天 ${hours} 小时` : `${days} 天`
  if (hours > 0) return minutes > 0 ? `${hours} 小时 ${minutes} 分` : `${hours} 小时`
  if (minutes > 0) return seconds > 0 ? `${minutes} 分 ${seconds} 秒` : `${minutes} 分`
  return `${seconds} 秒`
}

/**
 * 拉取任务日志分页数据。页码从 1 开始，请求时换算成后端从 0 起的 `pageNum`。
 *
 * @param {{page?:number, size?:number, status?:string|null, jobType?:string|null,
 *          bizScope?:string|null, bizType?:string|null, bizName?:string|null,
 *          signal?:AbortSignal}} [params]
 * @returns {Promise<{total:number, rows:Array}>}
 */
export async function listTaskLogs(params = {}) {
  const query = buildListParams({
    pageNum: pageToPageNum(params.page),
    pageSize: params.size,
    status: params.status,
    jobType: params.jobType,
    bizScope: params.bizScope,
    bizType: params.bizType,
    bizName: params.bizName,
  })
  const data = await http.get('/diff-runs', { params: query, signal: params.signal })
  return {
    total: Number(data?.total) || 0,
    rows: Array.isArray(data?.rows) ? data.rows : [],
  }
}

/**
 * 拉取单次运行的详情（记录全部列 + 派生计数与两类摘要）。
 *
 * 运行编号不存在时由 `http.js` 归一出 `NotFoundError`，调用方据此区分「不存在」
 * 与「加载失败」。
 *
 * @param {number|string} id 运行编号
 * @param {{signal?:AbortSignal}} [options]
 * @returns {Promise<object>}
 */
export function getTaskLog(id, options = {}) {
  return http.get(`/diff-runs/${encodeURIComponent(id)}`, { signal: options.signal })
}

/**
 * 拉取运行记录里出现过的任务类型选项（`value` 类型、`label` 最新流程名）。
 *
 * @param {{signal?:AbortSignal}} [options]
 * @returns {Promise<Array<{value:string, label:string}>>}
 */
export async function listRunJobTypes(options = {}) {
  const data = await http.get('/diff-run-options/job-types', { signal: options.signal })
  return Array.isArray(data) ? data : []
}

/**
 * 拉取某一级业务名称选项；`jobType` 为空表示不按任务类型收窄。
 *
 * 选项的 `value` 是业务编号、`label` 是名称；筛选参数比的是名称，调用方
 * 应取 `label` 作为筛选值（同 `MatchResultList` 的处理）。
 *
 * @param {string} path 选项端点相对路径
 * @param {string|null} jobType
 * @param {{signal?:AbortSignal}} options
 * @returns {Promise<Array<{value:string, label:string}>>}
 */
async function listRunDimensionOptions(path, jobType, options = {}) {
  const term = normalizeJobType(jobType)
  const data = await http.get(path, {
    params: term ? { job_type: term } : undefined,
    signal: options.signal,
  })
  return Array.isArray(data) ? data : []
}

/**
 * 拉取运行记录的一级业务名称（账号）选项，可按任务类型收窄。
 *
 * @param {string|null} [jobType]
 * @param {{signal?:AbortSignal}} [options]
 * @returns {Promise<Array<{value:string, label:string}>>}
 */
export function listRunBizScopeOptions(jobType, options = {}) {
  return listRunDimensionOptions('/diff-run-options/biz-scopes', jobType, options)
}

/**
 * 拉取运行记录的二级业务名称选项，可按任务类型收窄。
 *
 * @param {string|null} [jobType]
 * @param {{signal?:AbortSignal}} [options]
 * @returns {Promise<Array<{value:string, label:string}>>}
 */
export function listRunBizTypeOptions(jobType, options = {}) {
  return listRunDimensionOptions('/diff-run-options/biz-types', jobType, options)
}

/**
 * 拉取运行记录的三级业务名称选项，可按任务类型收窄。
 *
 * @param {string|null} [jobType]
 * @param {{signal?:AbortSignal}} [options]
 * @returns {Promise<Array<{value:string, label:string}>>}
 */
export function listRunBizNameOptions(jobType, options = {}) {
  return listRunDimensionOptions('/diff-run-options/biz-names', jobType, options)
}
