<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { isAbort } from '@/api/http'
import {
  DEFAULT_LIMIT,
  formatDuration,
  listRunBizNameOptions,
  listRunBizScopeOptions,
  listRunBizTypeOptions,
  listRunJobTypes,
  listTaskLogs,
  normalizeBizName,
  normalizeBizScope,
  normalizeBizType,
  normalizeJobType,
  normalizeStatus,
  runSummaryItems,
  STATUS_LABELS,
  STATUS_VALUES,
  statusLabel,
  triggerLabel,
} from '@/api/taskLogs'
import { STATUS_COLORS } from '@/diff/constants'

const route = useRoute()
const router = useRouter()

const SIZE_OPTIONS = [10, 20, 50, 100]

const STATUS_OPTIONS = [
  { value: '', label: '全部' },
  ...STATUS_VALUES.map((value) => ({ value, label: STATUS_LABELS[value] })),
]

// 地址即状态：非法值一律回落缺省，手改地址不会把页面弄坏
function rawQuery(key) {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const state = computed(() => {
  const rawPage = Math.floor(Number(route.query.page))
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1

  const rawSize = Math.floor(Number(route.query.size))
  const size = SIZE_OPTIONS.includes(rawSize) ? rawSize : DEFAULT_LIMIT

  return {
    status: normalizeStatus(rawQuery('status')),
    jobType: normalizeJobType(rawQuery('job_type')),
    bizScope: normalizeBizScope(rawQuery('biz_scope')),
    bizType: normalizeBizType(rawQuery('biz_type')),
    bizName: normalizeBizName(rawQuery('biz_name')),
    page,
    size,
  }
})

// 把过滤与分页折叠成地址 query：缺省值不写回，保持地址干净
function toQuery(next) {
  const query = {}
  if (next.status) query.status = next.status
  if (next.jobType) query.job_type = next.jobType
  if (next.bizScope) query.biz_scope = next.bizScope
  if (next.bizType) query.biz_type = next.bizType
  if (next.bizName) query.biz_name = next.bizName
  if (Number(next.page) > 1) query.page = String(next.page)
  if (Number(next.size) !== DEFAULT_LIMIT) query.size = String(next.size)
  return query
}

const QUERY_KEYS = ['status', 'job_type', 'biz_scope', 'biz_type', 'biz_name', 'page', 'size']

// 把冗余或非法的地址参数改写成规范形态，保持可分享
watch(
  () => route.query,
  (query) => {
    const canonical = toQuery(state.value)
    const same = QUERY_KEYS.every(
      (key) => String(query[key] ?? '') === String(canonical[key] ?? ''),
    )
    if (!same) router.replace({ query: canonical })
  },
  { immediate: true },
)

function updateQuery(patch) {
  router.push({ query: toQuery({ ...state.value, ...patch }) })
}

// ---- 选项 ----

let disposed = false

// 任务类型选项：取自运行记录（含已下线但仍有历史运行的类型）
const jobTypes = ref([])

function normalizeJobTypeOptions(items) {
  return items
    .map((item) => ({
      value: String(item?.value ?? ''),
      label: String(item?.label || item?.value || ''),
    }))
    .filter((item) => item.value)
}

async function loadJobTypes() {
  try {
    const items = await listRunJobTypes()
    if (!disposed) jobTypes.value = normalizeJobTypeOptions(items)
  } catch {
    // 选项失败不阻塞列表：下拉只剩「全部」，行内任务类型回落原始标识
  }
}

// 三级业务名称的展示名就是筛选值：接口的 value 是业务编号，而过滤参数比的是名称
function normalizeNameOptions(items) {
  return items
    .map((item) => {
      const label = String(item?.label || item?.value || '').trim()
      return { value: label, label }
    })
    .filter((item) => item.value)
}

// 某一级业务名称的选项：按任务类型缓存 + 在途去重 + 序号防旧响应覆盖当前下拉
function createDimensionOptions(fetcher) {
  const options = ref([])
  const cache = new Map()
  const inflight = new Map()
  let seq = 0

  async function ensure(jobType) {
    const key = jobType || ''
    if (cache.has(key)) {
      options.value = cache.get(key)
      return cache.get(key)
    }
    if (inflight.has(key)) return inflight.get(key)

    const token = (seq += 1)
    const request = fetcher(key)
      .then((items) => {
        const normalized = normalizeNameOptions(items)
        if (disposed) return normalized
        cache.set(key, normalized)
        // 只让最新一次请求覆盖下拉，慢响应不能把新类型的选项顶掉
        if (token === seq) options.value = normalized
        return normalized
      })
      .catch(() => null)
      .finally(() => inflight.delete(key))

    inflight.set(key, request)
    return request
  }

  function reset() {
    seq += 1
    cache.clear()
    inflight.clear()
  }

  return { options, ensure, reset }
}

const bizScopeDim = createDimensionOptions((jobType) => listRunBizScopeOptions(jobType))
const bizTypeDim = createDimensionOptions((jobType) => listRunBizTypeOptions(jobType))
const bizNameDim = createDimensionOptions((jobType) => listRunBizNameOptions(jobType))

async function ensureDimensions(jobType) {
  await Promise.all([
    bizScopeDim.ensure(jobType),
    bizTypeDim.ensure(jobType),
    bizNameDim.ensure(jobType),
  ])
}

// 直开、后退、前进与切换类型都走这里刷新三级业务选项；三级之间不做级联
watch(
  () => state.value.jobType,
  (jobType) => {
    ensureDimensions(jobType)
  },
  { immediate: true },
)

onMounted(loadJobTypes)

const ALL_OPTION = { value: '', label: '全部' }

// 地址里有、选项没返回（历史取值或接口失败）也要能回显，不能被吞掉
function withCurrentOption(items, current) {
  const base = [{ ...ALL_OPTION }, ...items]
  if (current && !base.some((option) => option.value === current)) {
    base.push({ value: current, label: current })
  }
  return base
}

const jobTypeOptions = computed(() => withCurrentOption(jobTypes.value, state.value.jobType))
const bizScopeOptions = computed(() =>
  withCurrentOption(bizScopeDim.options.value, state.value.bizScope),
)
const bizTypeOptions = computed(() =>
  withCurrentOption(bizTypeDim.options.value, state.value.bizType),
)
const bizNameOptions = computed(() =>
  withCurrentOption(bizNameDim.options.value, state.value.bizName),
)

const jobTypeLabels = computed(() => {
  const map = new Map()
  for (const item of jobTypes.value) map.set(item.value, item.label)
  return map
})

function jobTypeDisplayName(value) {
  return jobTypeLabels.value.get(value) || value || '—'
}

// ---- 过滤交互 ----

function onStatusChange(value) {
  updateQuery({ status: normalizeStatus(value), page: 1 })
}

// 切换任务类型只刷新选项并取数：不因新选项里没有旧业务取值而清空过滤
function onJobTypeChange(value) {
  updateQuery({ jobType: normalizeJobType(value), page: 1 })
}

function onBizScopeChange(value) {
  updateQuery({ bizScope: normalizeBizScope(value), page: 1 })
}

function onBizTypeChange(value) {
  updateQuery({ bizType: normalizeBizType(value), page: 1 })
}

function onBizNameChange(value) {
  updateQuery({ bizName: normalizeBizName(value), page: 1 })
}

// ---- 数据加载 ----

const loading = ref(false)
const errorMessage = ref('')
const pageData = ref({ total: 0, rows: [], page: 1, size: DEFAULT_LIMIT })

let seq = 0
let controller = null

async function load() {
  const token = (seq += 1)
  controller?.abort()
  controller = new AbortController()
  loading.value = true
  errorMessage.value = ''

  try {
    const payload = await listTaskLogs({
      page: state.value.page,
      size: state.value.size,
      status: state.value.status,
      jobType: state.value.jobType,
      bizScope: state.value.bizScope,
      bizType: state.value.bizType,
      bizName: state.value.bizName,
      signal: controller.signal,
    })
    if (token !== seq) return

    // 页码越界：当前页取不到条目时回第一页，而不是显示空表或把地址留在不存在的页码
    if (payload.rows.length === 0 && state.value.page > 1) {
      router.replace({ query: toQuery({ ...state.value, page: 1 }) })
      return
    }

    pageData.value = {
      total: payload.total,
      rows: payload.rows,
      page: state.value.page,
      size: state.value.size,
    }
  } catch (error) {
    if (token !== seq || isAbort(error)) return
    // 失败不能显示成「没有数据」：清空列表并交给错误提示
    errorMessage.value = error.message || '加载失败'
    pageData.value = { total: 0, rows: [], page: state.value.page, size: state.value.size }
  } finally {
    if (token === seq) loading.value = false
  }
}

// 五个条件或分页一变就重新取数；七个值放进一个 watch，不会取两次
watch(
  () => [
    state.value.status,
    state.value.jobType,
    state.value.bizScope,
    state.value.bizType,
    state.value.bizName,
    state.value.page,
    state.value.size,
  ],
  load,
  { immediate: true },
)

async function refresh() {
  bizScopeDim.reset()
  bizTypeDim.reset()
  bizNameDim.reset()
  await Promise.all([loadJobTypes(), ensureDimensions(state.value.jobType), load()])
}

onBeforeUnmount(() => {
  disposed = true
  seq += 1
  controller?.abort()
  bizScopeDim.reset()
  bizTypeDim.reset()
  bizNameDim.reset()
})

// ---- 表格 ----

const columns = [
  { title: '序号', key: 'ordinal', width: 72 },
  { title: '编号', key: 'id', width: 96 },
  { title: '状态', key: 'status', width: 96 },
  { title: '运行概要', key: 'run_summary', width: 160 },
  { title: '触发方式', key: 'trigger', width: 96 },
  { title: '任务类型', key: 'job_type', minWidth: 180 },
  { title: '一级业务', key: 'biz_scope', width: 150 },
  { title: '开始时间', key: 'started_at', width: 170 },
  { title: '结束时间', key: 'finished_at', width: 170 },
  { title: '运行时长', key: 'duration', width: 110 },
  { title: '创建时间', key: 'created_at', width: 170 },
  { title: '操作', key: 'actions', width: 96, fixed: 'right' },
]

// 序号按页码与条数派生，与运行编号无关；行标识仍由 row-key 取 record.id
const rows = computed(() =>
  pageData.value.rows.map((record, index) => ({
    ...record,
    ordinal: (pageData.value.page - 1) * pageData.value.size + index + 1,
    summary: runSummaryItems(record),
  })),
)

// 任务类型优先用该条记录自带的流程名称快照，再回落选项展示名，最后原始标识
function jobTypeText(record) {
  return record.job_name || jobTypeDisplayName(record.job_type)
}

function formatTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('zh-CN', { hour12: false })
}

function statusText(value) {
  return statusLabel(value) || '—'
}

function triggerText(value) {
  return triggerLabel(value) || '—'
}

// 运行时长由起止时间派生（不改接口）：缺任一时间、无法解析或倒挂时占位
function durationText(record) {
  return formatDuration(record.started_at, record.finished_at) || '—'
}

function onPageChange(page) {
  updateQuery({ page })
}

function onPageSizeChange(size) {
  updateQuery({ page: 1, size })
}

const hasFilters = computed(() =>
  Boolean(
    state.value.status ||
      state.value.jobType ||
      state.value.bizScope ||
      state.value.bizType ||
      state.value.bizName,
  ),
)

// 失败不能长成「没有数据」：空态文案要区分加载中、取数失败、有条件无命中与真的没有
const emptyDescription = computed(() => {
  if (loading.value) return '正在加载…'
  if (errorMessage.value) return '暂时无法获取数据'
  if (hasFilters.value) {
    const conditions = []
    if (state.value.status) {
      conditions.push(`状态「${statusText(state.value.status)}」`)
    }
    if (state.value.jobType) {
      conditions.push(`任务类型「${jobTypeDisplayName(state.value.jobType)}」`)
    }
    if (state.value.bizScope) conditions.push(`一级业务「${state.value.bizScope}」`)
    if (state.value.bizType) conditions.push(`二级业务「${state.value.bizType}」`)
    if (state.value.bizName) conditions.push(`三级业务「${state.value.bizName}」`)
    return `${conditions.join(' + ')} 条件下没有日志，可改选或恢复为「全部」`
  }
  return '还没有任务日志'
})

function openDetail(record) {
  // 详情地址带上列表当前的过滤与分页，返回列表时才能原样恢复
  router.push({
    name: 'task-log-detail',
    params: { id: record.id },
    query: toQuery(state.value),
  })
}
</script>

<template>
  <div class="page">
    <header class="page-head">
      <div class="filters">
        <div class="filter-field">
          <span class="filter-label">状态</span>
          <el-select
            :model-value="state.status"
            class="status-filter"
            aria-label="状态"
            :empty-values="[null, undefined]"
            @change="onStatusChange"
          >
            <el-option
              v-for="option in STATUS_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="filter-field">
          <span class="filter-label">任务类型</span>
          <el-select
            :model-value="state.jobType"
            class="dimension-filter"
            aria-label="任务类型"
            :empty-values="[null, undefined]"
            filterable
            @change="onJobTypeChange"
          >
            <el-option
              v-for="option in jobTypeOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="filter-field">
          <span class="filter-label">一级业务</span>
          <el-select
            :model-value="state.bizScope"
            class="dimension-filter"
            aria-label="一级业务"
            :empty-values="[null, undefined]"
            filterable
            @change="onBizScopeChange"
          >
            <el-option
              v-for="option in bizScopeOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="filter-field">
          <span class="filter-label">二级业务</span>
          <el-select
            :model-value="state.bizType"
            class="dimension-filter"
            aria-label="二级业务"
            :empty-values="[null, undefined]"
            filterable
            @change="onBizTypeChange"
          >
            <el-option
              v-for="option in bizTypeOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="filter-field">
          <span class="filter-label">三级业务</span>
          <el-select
            :model-value="state.bizName"
            class="dimension-filter"
            aria-label="三级业务"
            :empty-values="[null, undefined]"
            filterable
            @change="onBizNameChange"
          >
            <el-option
              v-for="option in bizNameOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
      </div>
      <div class="actions">
        <el-button :loading="loading" @click="refresh">刷新</el-button>
      </div>
    </header>

    <el-alert
      v-if="errorMessage"
      class="load-error"
      type="error"
      :closable="false"
      show-icon
      :title="`加载失败：${errorMessage}`"
    >
      <div class="load-error-body">
        <span>请确认后端服务已启动，然后重试。</span>
        <el-button size="small" @click="load">重试</el-button>
      </div>
    </el-alert>

    <el-table
      :data="errorMessage ? [] : rows"
      row-key="id"
      v-loading="loading"
      class="log-table"
    >
      <el-table-column
        v-for="column in columns"
        :key="column.key"
        :label="column.title"
        :width="column.width"
        :min-width="column.minWidth"
        :fixed="column.fixed"
      >
        <template #default="{ row: record }">
          <template v-if="column.key === 'ordinal'">
            <span class="mono" :title="`运行 #${record.id}`">{{ record.ordinal }}</span>
          </template>

          <template v-else-if="column.key === 'id'">
            <span class="mono" :title="`运行 #${record.id}`">{{ record.id }}</span>
          </template>

          <template v-else-if="column.key === 'status'">
            <el-tag :type="STATUS_COLORS[record.status] || 'info'">
              {{ statusText(record.status) }}
            </el-tag>
          </template>

          <template v-else-if="column.key === 'run_summary'">
            <div v-if="record.summary.length" class="run-summary">
              <span
                v-for="item in record.summary"
                :key="item.key"
                class="run-summary-item"
                :class="`run-summary-${item.key}`"
                :title="item.key === 'run_failed' ? record.error : undefined"
              >
                {{ item.label }}
              </span>
            </div>
            <span v-else class="placeholder">—</span>
          </template>

          <template v-else-if="column.key === 'trigger'">
            <span>{{ triggerText(record.trigger) }}</span>
          </template>

          <template v-else-if="column.key === 'job_type'">
            <span class="cell-ellipsis" :title="jobTypeText(record)">
              {{ jobTypeText(record) }}
            </span>
          </template>

          <template v-else-if="column.key === 'biz_scope'">
            <span
              v-if="String(record.biz_scope ?? '').trim()"
              class="cell-ellipsis"
              :title="record.biz_scope"
            >
              {{ record.biz_scope }}
            </span>
            <span v-else class="placeholder">—</span>
          </template>

          <template v-else-if="column.key === 'started_at'">
            <span class="time">{{ formatTime(record.started_at) }}</span>
          </template>

          <template v-else-if="column.key === 'finished_at'">
            <span class="time">{{ formatTime(record.finished_at) }}</span>
          </template>

          <template v-else-if="column.key === 'duration'">
            <span class="time">{{ durationText(record) }}</span>
          </template>

          <template v-else-if="column.key === 'created_at'">
            <span class="time">{{ formatTime(record.created_at) }}</span>
          </template>

          <template v-else-if="column.key === 'actions'">
            <el-button link type="primary" size="small" @click="openDetail(record)">
              查看详情
            </el-button>
          </template>
        </template>
      </el-table-column>

      <template #empty>
        <el-empty :description="emptyDescription" />
      </template>
    </el-table>

    <div class="table-pagination">
      <el-pagination
        layout="total, sizes, prev, pager, next"
        :total="pageData.total"
        :page-sizes="SIZE_OPTIONS"
        :current-page="state.page"
        :page-size="state.size"
        @current-change="onPageChange"
        @size-change="onPageSizeChange"
      />
    </div>
  </div>
</template>

<style scoped>
.page {
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px;
}

.page-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.filters {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  /* 不加宽度上限时整块会向左溢出被页头裁切 */
  max-width: 100%;
}

.filter-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  color: var(--pm-muted);
  font-size: 13px;
  white-space: nowrap;
}

.status-filter {
  width: 130px;
}

.dimension-filter {
  width: 170px;
}

.actions {
  display: flex;
  gap: 12px;
}

.load-error {
  margin-bottom: 16px;
}

.load-error-body {
  display: flex;
  align-items: center;
  gap: 12px;
}

.mono {
  font-family: ui-monospace, Consolas, 'Courier New', monospace;
}

.placeholder,
.time {
  color: var(--pm-muted);
}

.cell-ellipsis {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.run-summary {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  line-height: 1.4;
}

.run-summary-item {
  white-space: nowrap;
}

.run-summary-analysis_errors,
.run-summary-run_failed {
  color: #cf1322;
}

.run-summary-analysis_warnings,
.run-summary-persist_failures {
  color: #d48806;
}

.table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
