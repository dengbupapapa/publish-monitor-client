<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { isAbort } from '@/api/http'
import { formatDuration, getTaskLog, statusLabel, triggerLabel } from '@/api/taskLogs'
import { describeCronSafely } from '@/components/cron/cronText'
import { STATUS_COLORS } from '@/diff/constants'

const props = defineProps({
  id: { type: String, required: true },
})

const router = useRouter()
const route = useRoute()

const loading = ref(true)
const notFound = ref(false)
const errorMessage = ref('')
const payload = ref(null)

let seq = 0
let controller = null

async function load() {
  const token = (seq += 1)
  controller?.abort()
  controller = new AbortController()

  loading.value = true
  notFound.value = false
  errorMessage.value = ''
  payload.value = null

  try {
    payload.value = await getTaskLog(props.id, { signal: controller.signal })
  } catch (error) {
    if (token !== seq || isAbort(error)) return
    // 404 表示该运行编号不存在，和请求失败要分开呈现
    if (error.name === 'NotFoundError') notFound.value = true
    else errorMessage.value = error.message || '加载失败'
  } finally {
    if (token === seq) loading.value = false
  }
}

watch(() => props.id, load, { immediate: true })

onBeforeUnmount(() => {
  seq += 1
  controller?.abort()
})

function backToList() {
  // 详情地址带着列表的来源 query，回去时原样带回，否则会丢掉过滤与页码
  router.push({ name: 'task-log-list', query: route.query })
}

// ---- 展示派生 ----

/** 单值占位：null / undefined / 空白一律显示「—」。 */
function display(value) {
  if (value === null || value === undefined) return '—'
  const text = String(value).trim()
  return text || '—'
}

/** 长文本占位：保留原始换行，空白文本显示「—」。 */
function textBlock(value) {
  if (value === null || value === undefined) return '—'
  const text = String(value)
  return text.trim() ? text : '—'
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

// 运行时长由起止时间派生（口径同列表页）：缺任一时间、无法解析或倒挂时占位
const durationText = computed(() => {
  const value = payload.value
  return value ? formatDuration(value.started_at, value.finished_at) || '—' : '—'
})

// ---- 参数快照 ----

const snapshot = computed(() => {
  const value = payload.value?.params_snapshot
  return value && typeof value === 'object' ? value : null
})

const cronRaw = computed(() => {
  const value = snapshot.value?.cron
  return value === null || value === undefined ? '' : String(value).trim()
})

const cronDescription = computed(() => describeCronSafely(cronRaw.value))

const paramsText = computed(() => {
  const params = snapshot.value?.params
  if (params === null || params === undefined) return ''
  return JSON.stringify(params, null, 2)
})

// ---- 落库计数 ----

const COUNT_FIELDS = [
  { key: 'reference_snapshots', label: '参考侧快照数' },
  { key: 'input_snapshots', label: '输入侧快照数' },
  { key: 'match_results_created', label: '新建结论数' },
  { key: 'match_results_superseded', label: '被取代结论数' },
  { key: 'records', label: '差异记录数' },
  { key: 'ranges', label: '差异区间数' },
  { key: 'alignment', label: '对齐条目数' },
  { key: 'objects', label: '差异对象数' },
]

const countItems = computed(() => {
  const counts = payload.value?.counts && typeof payload.value.counts === 'object' ? payload.value.counts : {}
  return COUNT_FIELDS.map((field) => ({
    ...field,
    value: Number(counts[field.key]) || 0,
  }))
})

// ---- 列表型字段（空数组也要渲染区块，只显示「无」） ----

const matchResultIds = computed(() =>
  Array.isArray(payload.value?.match_result_ids) ? payload.value.match_result_ids : [],
)

const rejectedTotal = computed(() => Number(payload.value?.rejected?.total) || 0)

const rejectedItems = computed(() =>
  Array.isArray(payload.value?.rejected?.items) ? payload.value.rejected.items : [],
)

const warnings = computed(() =>
  Array.isArray(payload.value?.analysis_issues?.warnings) ? payload.value.analysis_issues.warnings : [],
)

const errors = computed(() =>
  Array.isArray(payload.value?.analysis_issues?.errors) ? payload.value.analysis_issues.errors : [],
)
</script>

<template>
  <div class="detail-page">
    <header class="detail-head">
      <div class="head-left">
        <el-button link type="primary" size="small" @click="backToList">← 返回列表</el-button>
        <span class="head-title mono" :title="`运行 #${display(payload?.id ?? id)}`">
          运行 #{{ display(payload?.id ?? id) }}
        </span>
        <el-tag v-if="payload" :type="STATUS_COLORS[payload.status] || 'info'">
          {{ statusText(payload.status) }}
        </el-tag>
        <span v-if="payload" class="detail-meta">触发方式：{{ triggerText(payload.trigger) }}</span>
      </div>
      <el-button v-if="payload" size="small" :loading="loading" @click="load">刷新</el-button>
    </header>

    <div class="detail-body">
      <div v-if="loading" class="state">
        <!-- Element Plus 没有 Spin 组件，用加载指令等价承载转圈与提示文案 -->
        <div class="spin-holder" v-loading="true" element-loading-text="正在加载任务日志…"></div>
      </div>

      <el-result
        v-else-if="notFound"
        class="state"
        icon="warning"
        title="任务日志不存在"
        sub-title="该运行编号不存在，可能链接有误或记录已被清理。"
      >
        <template #extra>
          <el-button type="primary" @click="backToList">返回列表</el-button>
        </template>
      </el-result>

      <el-result v-else-if="errorMessage" class="state" icon="error" title="加载失败" :sub-title="errorMessage">
        <template #extra>
          <el-button type="primary" @click="load">重试</el-button>
          <el-button @click="backToList">返回列表</el-button>
        </template>
      </el-result>

      <div v-else-if="payload" class="detail-content">
        <section class="block">
          <h2 class="block-title">基本信息</h2>
          <el-descriptions :column="2" border class="info-grid">
            <el-descriptions-item label="运行编号">
              <span class="mono">{{ display(payload.id) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="状态">
              {{ statusText(payload.status) }}
            </el-descriptions-item>
            <el-descriptions-item label="触发方式">
              {{ triggerText(payload.trigger) }}
            </el-descriptions-item>
            <el-descriptions-item label="计划任务编号">
              {{ display(payload.schedule_id) }}
            </el-descriptions-item>
            <el-descriptions-item label="任务类型">
              <span class="mono">{{ display(payload.job_type) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="流程名称">
              {{ display(payload.job_name) }}
            </el-descriptions-item>
            <el-descriptions-item label="账号">
              {{ display(payload.biz_scope) }}
            </el-descriptions-item>
            <el-descriptions-item label="账号编号">
              {{ display(payload.biz_scope_id) }}
            </el-descriptions-item>
            <el-descriptions-item label="二级业务">
              {{ display(payload.biz_type) }}
            </el-descriptions-item>
            <el-descriptions-item label="二级业务编号">
              {{ display(payload.biz_type_id) }}
            </el-descriptions-item>
            <el-descriptions-item label="三级业务">
              {{ display(payload.biz_name) }}
            </el-descriptions-item>
            <el-descriptions-item label="三级业务编号">
              {{ display(payload.biz_name_id) }}
            </el-descriptions-item>
            <el-descriptions-item label="分组标识">
              {{ display(payload.group_id) }}
            </el-descriptions-item>
            <el-descriptions-item label="触发幂等键">
              <span class="mono">{{ display(payload.request_key) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="开始时间">
              <span class="time">{{ formatTime(payload.started_at) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="结束时间">
              <span class="time">{{ formatTime(payload.finished_at) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="运行时长">
              <span class="time">{{ durationText }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="创建时间">
              <span class="time">{{ formatTime(payload.created_at) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="更新时间">
              <span class="time">{{ formatTime(payload.updated_at) }}</span>
            </el-descriptions-item>
          </el-descriptions>
        </section>

        <section class="block">
          <h2 class="block-title">失败原因与说明</h2>
          <div class="text-row">
            <span class="text-label">失败原因</span>
            <pre class="text-block">{{ textBlock(payload.error) }}</pre>
          </div>
          <div class="text-row">
            <span class="text-label">说明</span>
            <pre class="text-block">{{ textBlock(payload.note) }}</pre>
          </div>
        </section>

        <section class="block">
          <h2 class="block-title">参数快照</h2>
          <template v-if="snapshot">
            <el-descriptions :column="1" border>
              <el-descriptions-item label="任务名称">
                {{ display(snapshot.schedule_name) }}
              </el-descriptions-item>
              <el-descriptions-item label="任务规则">
                <div class="cron-cell">
                  <span>{{ cronDescription || '—' }}</span>
                  <span v-if="cronRaw && cronDescription !== cronRaw" class="cron-raw mono">
                    {{ cronRaw }}
                  </span>
                </div>
              </el-descriptions-item>
              <el-descriptions-item label="流程参数">
                <pre v-if="paramsText" class="code-block">{{ paramsText }}</pre>
                <span v-else class="placeholder">—</span>
              </el-descriptions-item>
            </el-descriptions>
          </template>
          <p v-else class="empty-hint">无参数快照</p>
        </section>

        <section class="block">
          <h2 class="block-title">落库计数</h2>
          <div class="count-grid">
            <div v-for="item in countItems" :key="item.key" class="count-card">
              <span class="count-label">{{ item.label }}</span>
              <span class="count-value mono">{{ item.value }}</span>
            </div>
          </div>
        </section>

        <section class="block">
          <h2 class="block-title">匹配结论编号</h2>
          <div v-if="matchResultIds.length" class="id-list">
            <RouterLink
              v-for="rid in matchResultIds"
              :key="rid"
              class="id-link mono"
              :to="{ name: 'match-result-detail', params: { id: rid } }"
            >
              {{ rid }}
            </RouterLink>
          </div>
          <p v-else class="empty-hint">无</p>
        </section>

        <section class="block">
          <h2 class="block-title">被拒篇目</h2>
          <div class="rejected-summary">
            <span>总数：<span class="mono">{{ rejectedTotal }}</span></span>
          </div>
          <el-table v-if="rejectedItems.length" :data="rejectedItems" size="small" class="rejected-table">
            <el-table-column label="输入侧标识" min-width="220">
              <template #default="{ row }">
                <span v-if="display(row.input_article_id) !== '—'" class="mono cell-break">
                  {{ row.input_article_id }}
                </span>
                <span v-else class="placeholder">—</span>
              </template>
            </el-table-column>
            <el-table-column label="被拒原因" min-width="260">
              <template #default="{ row }">
                <span class="reason-text">{{ display(row.reason) }}</span>
              </template>
            </el-table-column>
          </el-table>
          <p v-else class="empty-hint">无</p>
        </section>

        <section class="block">
          <h2 class="block-title">分析期问题</h2>
          <div class="issue-group">
            <span class="text-label">告警（{{ warnings.length }}）</span>
            <ul v-if="warnings.length" class="issue-list">
              <li v-for="(item, index) in warnings" :key="index">{{ item }}</li>
            </ul>
            <p v-else class="empty-hint">无</p>
          </div>
          <div class="issue-group">
            <span class="text-label">错误（{{ errors.length }}）</span>
            <ul v-if="errors.length" class="issue-list issue-errors">
              <li v-for="(item, index) in errors" :key="index">{{ item }}</li>
            </ul>
            <p v-else class="empty-hint">无</p>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

.detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 24px;
  border-bottom: 1px solid var(--pm-line);
  background: var(--pm-panel);
  flex-wrap: wrap;
}

.head-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.head-title {
  font-size: 13px;
  color: var(--pm-text, inherit);
}

.detail-meta {
  color: var(--pm-muted);
  font-size: 12px;
}

.detail-body {
  flex: 1;
  min-height: 0;
  padding: 20px 24px 32px;
}

.state {
  padding-top: 48px;
}

.spin-holder {
  min-height: 240px;
}

.detail-content {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.block-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.mono {
  font-family: ui-monospace, Consolas, 'Courier New', monospace;
}

.time,
.placeholder {
  color: var(--pm-muted);
}

.text-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.text-label {
  color: var(--pm-muted);
  font-size: 13px;
  white-space: nowrap;
  padding-top: 4px;
}

.text-block {
  margin: 0;
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--pm-line);
  border-radius: 4px;
  background: var(--pm-panel);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.cron-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cron-raw {
  color: var(--pm-muted);
  font-size: 12px;
}

.code-block {
  margin: 0;
  max-height: 320px;
  overflow: auto;
  font-family: ui-monospace, Consolas, 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.count-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
}

.count-card {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--pm-line);
  border-radius: 4px;
  background: var(--pm-panel);
}

.count-label {
  color: var(--pm-muted);
  font-size: 13px;
  white-space: nowrap;
}

.count-value {
  font-size: 15px;
  font-weight: 600;
}

.id-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.id-link {
  color: #4c8ef7;
  text-decoration: none;
  font-size: 13px;
}

.id-link:hover {
  text-decoration: underline;
}

.rejected-summary {
  font-size: 13px;
  color: var(--pm-muted);
}

.rejected-table {
  width: 100%;
}

.cell-break {
  word-break: break-all;
}

.reason-text {
  display: block;
  white-space: pre-wrap;
  word-break: break-word;
}

.issue-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.issue-list {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.issue-errors {
  color: #cf1322;
}

.empty-hint {
  margin: 0;
  color: var(--pm-muted);
  font-size: 13px;
}
</style>
