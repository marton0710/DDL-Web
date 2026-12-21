<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NPagination, NIcon, NInput, NSelect, NSpin, useMessage } from 'naive-ui'
import {
  AlarmOutline,
  AlertCircleOutline,
  CalendarOutline,
  CheckmarkCircle,
  CheckmarkCircleOutline,
  CheckmarkOutline,
  ClipboardOutline,
  FlameOutline,
  HourglassOutline,
  OpenOutline,
  RefreshOutline,
  SearchOutline,
  TimeOutline,
} from '@vicons/ionicons5'
import MainHeader from '../components/MainHeader.vue'
import HomeworkCalendarModal from '../components/HomeworkCalendarModal.vue'
import { homeworkApi } from '../api/homework'
import { getApiErrorMessage } from '../api/client'
import type { Homework, HomeworkResponse } from '../api/types'
import { getPlatformMeta, PLATFORM_META, PLATFORM_OPTIONS, type PlatformFilter } from '../domain/platform'
import { useAuthenticationError } from '../composables/useAuthenticationError'
import { useCurrentTime } from '../composables/useCurrentTime'
import {
  formatDeadlineDate,
  formatRemaining,
  formatTimelineDate,
  formatTimelineTime,
  formatUpdatedAt,
  getHomeworkState,
  isInCurrentWeek,
  parseDeadline,
} from '../utils/homework'

type TaskFilter = 'pending' | 'soon' | 'overdue' | 'done' | 'all'

const router = useRouter()
const message = useMessage()
const handleAuthenticationError = useAuthenticationError()
const now = useCurrentTime()
const taskFilter = ref<TaskFilter>('pending')
const platformFilter = ref<PlatformFilter>('all')
const courseFilter = ref('all')
const keyword = ref('')
const page = ref(1)
const pageSize = 10
const homeworks = ref<Homework[]>([])
const lastRefreshTime = ref<string | null>(null)
const loading = ref(false)
const refreshing = ref(false)
const updatingHomeworkIds = ref(new Set<string>())
const refreshDisabled = computed(() => loading.value || refreshing.value || updatingHomeworkIds.value.size > 0)
const calendarVisible = ref(false)

const todayFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  weekday: 'long',
})
const todayLabel = computed(() => todayFormatter.format(now.value))

const courseSelectOptions = computed(() => [
  { label: '全部课程', value: 'all' },
  ...[...new Set(homeworks.value.map((item) => item.course_name).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, 'zh-CN'))
    .map((course) => ({ label: course, value: course })),
])

const statistics = computed(() => {
  const counts = { all: homeworks.value.length, pending: 0, soon: 0, overdue: 0, done: 0 }
  for (const homework of homeworks.value) {
    if (homework.done) {
      counts.done++
    } else {
      counts.pending++
      const state = getHomeworkState(homework, now.value)
      if (state === 'soon' || state === 'overdue') counts[state]++
    }
  }
  return counts
})

const deadlineTimestamps = computed(() => new Map(homeworks.value.map((homework) => [
  homework,
  parseDeadline(homework.deadline)?.getTime() ?? Number.MAX_SAFE_INTEGER,
])))

const completionRate = computed(() => (
  statistics.value.all ? Math.round((statistics.value.done / statistics.value.all) * 100) : 0
))

const RING_RADIUS = 38
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS
const ringDashOffset = computed(() => (
  RING_CIRCUMFERENCE * (1 - completionRate.value / 100)
))

function homeworkSortGroup(homework: Homework, now: number): number {
  if (homework.done) return 3

  const deadlineTimestamp = getDeadlineTimestamp(homework)
  if (deadlineTimestamp === Number.MAX_SAFE_INTEGER) return 2
  return deadlineTimestamp < now ? 1 : 0
}

function getDeadlineTimestamp(homework: Homework): number {
  return deadlineTimestamps.value.get(homework)!
}

function compareDeadlines(left: Homework, right: Homework): number {
  return getDeadlineTimestamp(left) - getDeadlineTimestamp(right)
}

function compareHomeworks(left: Homework, right: Homework, now: number): number {
  const groupDifference = homeworkSortGroup(left, now) - homeworkSortGroup(right, now)
  if (groupDifference !== 0) return groupDifference
  if (left.done && right.done) {
    const leftTimestamp = getDeadlineTimestamp(left)
    const rightTimestamp = getDeadlineTimestamp(right)
    if (leftTimestamp === Number.MAX_SAFE_INTEGER || rightTimestamp === Number.MAX_SAFE_INTEGER) {
      return leftTimestamp - rightTimestamp
    }
    return rightTimestamp - leftTimestamp
  }
  return compareDeadlines(left, right)
}

const filteredHomeworks = computed(() => {
  const normalizedKeyword = keyword.value.trim().toLocaleLowerCase('zh-CN')

  return homeworks.value
    .filter((homework) => {
      if (platformFilter.value !== 'all' && homework.platform !== platformFilter.value) return false
      if (courseFilter.value !== 'all' && homework.course_name !== courseFilter.value) return false
      if (
        normalizedKeyword
        && !`${homework.title} ${homework.course_name}`.toLocaleLowerCase('zh-CN').includes(normalizedKeyword)
      ) return false

      if (taskFilter.value === 'pending') return !homework.done
      if (taskFilter.value === 'all') return true
      return getHomeworkState(homework, now.value) === taskFilter.value
    })
    .sort((left, right) => compareHomeworks(left, right, now.value))
})

const pageCount = computed(() => Math.max(1, Math.ceil(filteredHomeworks.value.length / pageSize)))
const pagedHomeworks = computed(() => {
  const start = (page.value - 1) * pageSize
  return filteredHomeworks.value.slice(start, start + pageSize)
})

const priorityHomework = computed(() =>
  homeworks.value
    .filter((item) => (
      !item.done
      && getDeadlineTimestamp(item) !== Number.MAX_SAFE_INTEGER
      && getHomeworkState(item, now.value) !== 'overdue'
    ))
    .sort(compareDeadlines)[0] ?? null,
)

const timelineHomeworks = computed(() =>
  homeworks.value
    .filter((item) => (
      !item.done
      && isInCurrentWeek(item, new Date(now.value))
      && getHomeworkState(item, now.value) !== 'overdue'
    ))
    .sort(compareDeadlines)
    .slice(0, 5),
)

const platformSummary = computed(() => {
  const pendingTotal = Math.max(1, statistics.value.pending)
  return PLATFORM_META.map((platform) => {
    const count = homeworks.value.filter((item) => item.platform === platform.name && !item.done).length
    return {
      ...platform,
      count,
      ratio: statistics.value.pending ? Math.round((count / pendingTotal) * 100) : 0,
    }
  })
})

watch([taskFilter, platformFilter, courseFilter, keyword], () => {
  page.value = 1
})

watch(pageCount, (nextPageCount) => {
  if (page.value > nextPageCount) page.value = nextPageCount
})

function applyHomeworkSnapshot(snapshot: HomeworkResponse) {
  homeworks.value = snapshot.homeworks
  lastRefreshTime.value = snapshot.last_refresh_time
  page.value = 1
}

async function loadHomeworks() {
  loading.value = true
  try {
    applyHomeworkSnapshot(await homeworkApi.getHomeworks())
    return true
  } catch (error) {
    if (!await handleAuthenticationError(error)) {
      message.error(`作业列表加载失败：${getApiErrorMessage(error, '请稍后重试')}`)
    }
    return false
  } finally {
    loading.value = false
  }
}

async function refreshHomeworks() {
  if (refreshDisabled.value) return
  const platform = platformFilter.value
  const target = platform === 'all' ? '全部平台' : platform
  refreshing.value = true
  try {
    const warnings = await homeworkApi.refresh(platform)
    warnings.forEach((warning) => message.warning(`平台刷新失败：${warning}`))
    const loaded = await loadHomeworks()
    if (loaded && !warnings.length) message.success(`${target}作业已刷新`)
  } catch (error) {
    if (await handleAuthenticationError(error)) return
    message.error(`${target}作业刷新失败：${getApiErrorMessage(error, '请稍后重试')}`)
  } finally {
    refreshing.value = false
  }
}

async function changeCompletion(homework: Homework) {
  if (refreshing.value || !homework.id || updatingHomeworkIds.value.has(homework.id)) return
  const completed = !homework.done
  updatingHomeworkIds.value.add(homework.id)

  try {
    await homeworkApi.setCompleted(homework.id, completed)
    homework.done = completed
  } catch (error) {
    if (await handleAuthenticationError(error)) return
    message.error(getApiErrorMessage(error, '更新完成状态失败'))
  } finally {
    updatingHomeworkIds.value.delete(homework.id)
  }
}

function resetFilters() {
  taskFilter.value = 'all'
  platformFilter.value = 'all'
  courseFilter.value = 'all'
  keyword.value = ''
}

onMounted(loadHomeworks)
</script>

<template>
  <div class="home-page">
    <MainHeader />

    <main class="page-shell home-main">
      <header class="workspace-heading">
        <div class="heading-copy">
          <span class="date-pill">
            <i class="live-dot" aria-hidden="true" />
            {{ todayLabel }}
          </span>
          <h1>作业总览</h1>
          <p v-if="statistics.pending">
            当前还有 <strong class="tabular-nums">{{ statistics.pending }}</strong> 项待完成
            <template v-if="statistics.soon">
              ，其中 <em class="tabular-nums">{{ statistics.soon }}</em> 项将在 24 小时内截止
            </template>
          </p>
          <p v-else>太棒了，当前没有待完成作业。</p>
        </div>

        <div class="heading-actions">
          <NButton class="heading-action calendar-btn" size="large" secondary @click="calendarVisible = true">
            <template #icon><NIcon><CalendarOutline /></NIcon></template>
            日历视图
          </NButton>
          <NButton
            class="heading-action refresh-btn"
            type="primary"
            size="large"
            :loading="refreshing"
            :disabled="refreshDisabled"
            @click="refreshHomeworks"
          >
            <template v-if="platformFilter === 'all'" #icon><NIcon><RefreshOutline /></NIcon></template>
            {{ refreshing ? '正在刷新' : `刷新${platformFilter === 'all' ? '作业' : platformFilter}` }}
          </NButton>
          <small class="updated-time tabular-nums">全局最近刷新：{{ formatUpdatedAt(lastRefreshTime) }}</small>
        </div>
      </header>

      <section class="overview-grid" aria-label="作业概况">
        <article class="focus-card" :class="priorityHomework ? getHomeworkState(priorityHomework, now) : ''">
          <span class="focus-icon"><NIcon><AlarmOutline /></NIcon></span>
          <div class="focus-copy">
            <span class="focus-kicker">优先关注</span>
            <template v-if="priorityHomework">
              <a v-if="priorityHomework.url" :href="priorityHomework.url" target="_blank" rel="noopener noreferrer">
                <span>{{ priorityHomework.title }}</span>
                <NIcon class="external-icon"><OpenOutline /></NIcon>
              </a>
              <strong v-else>{{ priorityHomework.title }}</strong>
              <p class="tabular-nums">
                {{ priorityHomework.course_name || '未分类课程' }} ·
                {{ formatDeadlineDate(priorityHomework.deadline) }} {{ formatTimelineTime(priorityHomework.deadline) }}
              </p>
            </template>
            <template v-else>
              <strong>暂无待截止作业</strong>
              <p>保持节奏，所有临期任务都已清空</p>
            </template>
          </div>
          <b v-if="priorityHomework" class="focus-remaining tabular-nums" :class="getHomeworkState(priorityHomework, now)">
            {{ formatRemaining(priorityHomework, now) }}
          </b>
        </article>

        <div class="metric-grid" role="group" aria-label="快速按状态筛选">
          <button
            type="button"
            class="metric-card pending"
            :class="{ active: taskFilter === 'pending' }"
            @click="taskFilter = 'pending'"
          >
            <span class="metric-icon"><NIcon><HourglassOutline /></NIcon></span>
            <strong class="tabular-nums">{{ statistics.pending }}</strong>
            <span>待完成</span>
          </button>
          <button
            type="button"
            class="metric-card soon"
            :class="{ active: taskFilter === 'soon' }"
            @click="taskFilter = 'soon'"
          >
            <span class="metric-icon"><NIcon><FlameOutline /></NIcon></span>
            <strong class="tabular-nums">{{ statistics.soon }}</strong>
            <span>24 小时内</span>
          </button>
          <button
            type="button"
            class="metric-card overdue"
            :class="{ active: taskFilter === 'overdue' }"
            @click="taskFilter = 'overdue'"
          >
            <span class="metric-icon"><NIcon><AlertCircleOutline /></NIcon></span>
            <strong class="tabular-nums">{{ statistics.overdue }}</strong>
            <span>已逾期</span>
          </button>
          <button
            type="button"
            class="metric-card done"
            :class="{ active: taskFilter === 'done' }"
            @click="taskFilter = 'done'"
          >
            <span class="metric-icon"><NIcon><CheckmarkCircleOutline /></NIcon></span>
            <strong class="tabular-nums">{{ statistics.done }}</strong>
            <span>已完成</span>
          </button>
        </div>
      </section>

      <div class="workspace-grid">
        <section class="task-panel">
          <header class="panel-heading">
            <div class="panel-title-wrap">
              <h2>任务列表</h2>
              <span class="result-badge tabular-nums">{{ filteredHomeworks.length }} 项</span>
            </div>
            <NInput v-model:value="keyword" class="task-search" clearable placeholder="搜索作业或课程…">
              <template #prefix><NIcon><SearchOutline /></NIcon></template>
            </NInput>
          </header>

          <div class="task-toolbar">
            <div class="status-tabs" role="group" aria-label="任务状态筛选">
              <button
                type="button"
                class="status-tab"
                :class="{ active: taskFilter === 'pending' }"
                :aria-pressed="taskFilter === 'pending'"
                @click="taskFilter = 'pending'"
              >
                待完成 <em class="tabular-nums">{{ statistics.pending }}</em>
              </button>
              <button
                type="button"
                class="status-tab"
                :class="{ active: taskFilter === 'soon' }"
                :aria-pressed="taskFilter === 'soon'"
                @click="taskFilter = 'soon'"
              >
                即将截止
              </button>
              <button
                type="button"
                class="status-tab"
                :class="{ active: taskFilter === 'overdue' }"
                :aria-pressed="taskFilter === 'overdue'"
                @click="taskFilter = 'overdue'"
              >
                已逾期
              </button>
              <button
                type="button"
                class="status-tab"
                :class="{ active: taskFilter === 'done' }"
                :aria-pressed="taskFilter === 'done'"
                @click="taskFilter = 'done'"
              >
                已完成
              </button>
              <button
                type="button"
                class="status-tab"
                :class="{ active: taskFilter === 'all' }"
                :aria-pressed="taskFilter === 'all'"
                @click="taskFilter = 'all'"
              >
                全部
              </button>
            </div>
            <div class="select-filters">
              <NSelect
                v-model:value="platformFilter"
                class="filter-select platform-filter"
                :options="PLATFORM_OPTIONS"
                aria-label="选择平台"
              />
              <NSelect
                v-model:value="courseFilter"
                class="filter-select course-filter"
                :options="courseSelectOptions"
                aria-label="选择课程"
              />
            </div>
          </div>

          <div class="desktop-task-list">
            <table>
              <colgroup>
                <col class="task-col-title" />
                <col class="task-col-platform" />
                <col class="task-col-deadline" />
                <col class="task-col-remaining" />
                <col class="task-col-action" />
              </colgroup>
              <thead>
                <tr>
                  <th>作业与课程</th>
                  <th>来源平台</th>
                  <th>截止时间</th>
                  <th>剩余时间</th>
                  <th>状态操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="loading">
                  <td class="table-message" colspan="5"><NSpin size="small" />正在加载作业…</td>
                </tr>
                <tr v-else-if="pagedHomeworks.length === 0">
                  <td class="table-message empty-table" colspan="5">
                    <span class="empty-icon"><NIcon><ClipboardOutline /></NIcon></span>
                    <strong>{{ homeworks.length ? '没有符合条件的作业' : '还没有同步到作业' }}</strong>
                    <p>{{ homeworks.length ? '试试调整筛选条件或清空搜索关键词。' : '先绑定学习平台，再点击右上角刷新作业。' }}</p>
                    <NButton v-if="homeworks.length" type="primary" secondary size="small" @click="resetFilters">清除筛选</NButton>
                    <NButton v-else type="primary" secondary size="small" @click="router.push('/profile')">去绑定平台</NButton>
                  </td>
                </tr>
                <tr
                  v-for="homework in pagedHomeworks"
                  v-else
                  :key="homework.id ?? `${homework.platform}-${homework.title}`"
                  :class="[getHomeworkState(homework, now), { completed: homework.done }]"
                >
                  <td>
                    <div class="task-title-cell">
                      <a v-if="homework.url" :href="homework.url" target="_blank" rel="noopener noreferrer">
                        <span>{{ homework.title }}</span>
                        <NIcon class="row-link-icon"><OpenOutline /></NIcon>
                      </a>
                      <strong v-else>{{ homework.title }}</strong>
                      <span>{{ homework.course_name || '未分类课程' }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="platform-chip" :class="getPlatformMeta(homework.platform).className">
                      <i />{{ homework.platform }}
                    </span>
                  </td>
                  <td>
                    <div class="deadline-cell tabular-nums">
                      <strong>{{ formatDeadlineDate(homework.deadline) }}</strong>
                      <span>{{ formatTimelineTime(homework.deadline) }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="remaining-chip tabular-nums" :class="getHomeworkState(homework, now)">
                      {{ formatRemaining(homework, now) }}
                    </span>
                  </td>
                  <td>
                    <NButton
                      class="complete-btn"
                      :type="homework.done ? 'success' : 'default'"
                      :secondary="homework.done"
                      size="small"
                      :loading="!!homework.id && updatingHomeworkIds.has(homework.id)"
                      :disabled="refreshing || !homework.id || updatingHomeworkIds.has(homework.id)"
                      :aria-label="`${homework.done ? '撤销完成' : '标记完成'}：${homework.title}`"
                      @click="changeCompletion(homework)"
                    >
                      <template #icon>
                        <NIcon>
                          <CheckmarkCircle v-if="homework.done" />
                          <CheckmarkOutline v-else />
                        </NIcon>
                      </template>
                      {{ homework.done ? '已完成' : '完成' }}
                    </NButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="mobile-task-list">
            <div v-if="loading" class="mobile-loading"><NSpin size="small" />正在加载作业…</div>
            <div v-else-if="pagedHomeworks.length === 0" class="mobile-empty">
              <span class="empty-icon"><NIcon><ClipboardOutline /></NIcon></span>
              <strong>{{ homeworks.length ? '没有符合条件的作业' : '还没有同步到作业' }}</strong>
              <p>{{ homeworks.length ? '调整筛选条件后再看看。' : '先绑定学习平台，再刷新作业。' }}</p>
              <NButton type="primary" secondary size="small" @click="homeworks.length ? resetFilters() : router.push('/profile')">
                {{ homeworks.length ? '清除筛选' : '去绑定平台' }}
              </NButton>
            </div>
            <article
              v-for="homework in pagedHomeworks"
              v-else
              :key="homework.id ?? `${homework.platform}-${homework.title}`"
              :class="[getHomeworkState(homework, now), { completed: homework.done }]"
            >
              <div class="mobile-task-head">
                <span class="platform-chip" :class="getPlatformMeta(homework.platform).className"><i />{{ homework.platform }}</span>
                <span class="remaining-chip tabular-nums" :class="getHomeworkState(homework, now)">{{ formatRemaining(homework, now) }}</span>
              </div>
              <a v-if="homework.url" class="mobile-task-title" :href="homework.url" target="_blank" rel="noopener noreferrer">{{ homework.title }}</a>
              <strong v-else class="mobile-task-title">{{ homework.title }}</strong>
              <p>{{ homework.course_name || '未分类课程' }}</p>
              <footer>
                <span class="tabular-nums"><NIcon><TimeOutline /></NIcon>{{ formatDeadlineDate(homework.deadline) }} {{ formatTimelineTime(homework.deadline) }}</span>
                <NButton
                  :type="homework.done ? 'success' : 'default'"
                  :secondary="homework.done"
                  size="small"
                  :loading="!!homework.id && updatingHomeworkIds.has(homework.id)"
                  :disabled="refreshing || !homework.id || updatingHomeworkIds.has(homework.id)"
                  :aria-label="`${homework.done ? '撤销完成' : '标记完成'}：${homework.title}`"
                  @click="changeCompletion(homework)"
                >
                  <template #icon>
                    <NIcon>
                      <CheckmarkCircle v-if="homework.done" />
                      <CheckmarkOutline v-else />
                    </NIcon>
                  </template>
                  {{ homework.done ? '已完成' : '完成' }}
                </NButton>
              </footer>
            </article>
          </div>

          <footer v-if="filteredHomeworks.length" class="panel-footer">
            <span class="tabular-nums">第 {{ page }} / {{ pageCount }} 页 · 共 {{ filteredHomeworks.length }} 条</span>
            <NPagination v-model:page="page" class="pagination" :page-count="pageCount" :page-slot="5" size="small" aria-label="作业分页" />
          </footer>
        </section>

        <aside class="side-column">
          <section class="side-card upcoming-card">
            <header>
              <div>
                <span>本周时间线</span>
                <h2>接下来截止</h2>
              </div>
              <button type="button" class="side-link-btn" @click="calendarVisible = true">日历</button>
            </header>
            <div v-if="timelineHomeworks.length" class="upcoming-list">
              <article v-for="homework in timelineHomeworks" :key="homework.id ?? `${homework.platform}-${homework.title}`">
                <span class="timeline-rail" aria-hidden="true">
                  <i :class="getPlatformMeta(homework.platform).className" />
                </span>
                <div class="timeline-content">
                  <div class="timeline-meta tabular-nums">
                    <time>{{ formatTimelineDate(homework.deadline) }} {{ formatTimelineTime(homework.deadline) }}</time>
                  </div>
                  <a v-if="homework.url" :href="homework.url" target="_blank" rel="noopener noreferrer">{{ homework.title }}</a>
                  <strong v-else>{{ homework.title }}</strong>
                  <span>{{ homework.course_name || homework.platform }}</span>
                </div>
              </article>
            </div>
            <div v-else class="side-empty">
              <span class="side-empty-icon"><NIcon><CheckmarkCircleOutline /></NIcon></span>
              <strong>本周暂无待截止作业</strong>
              <span>轻松一下，或查看完整日历</span>
            </div>
          </section>

          <section class="side-card progress-card">
            <header>
              <div>
                <span>全部作业</span>
                <h2>完成进度</h2>
              </div>
            </header>
            <template v-if="statistics.all">
              <div class="progress-ring-row">
                <div class="ring-wrapper" aria-hidden="true">
                  <svg viewBox="0 0 92 92" class="progress-ring-svg">
                    <defs>
                      <linearGradient id="ddlProgressGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#3b82f6" />
                        <stop offset="100%" stop-color="#6366f1" />
                      </linearGradient>
                    </defs>
                    <circle class="ring-track" cx="46" cy="46" :r="RING_RADIUS" />
                    <circle
                      class="ring-fill"
                      cx="46"
                      cy="46"
                      :r="RING_RADIUS"
                      :stroke-dasharray="RING_CIRCUMFERENCE"
                      :stroke-dashoffset="ringDashOffset"
                    />
                  </svg>
                  <strong class="ring-value tabular-nums">{{ completionRate }}%</strong>
                </div>
                <div class="progress-stats">
                  <div>
                    <strong class="tabular-nums">{{ statistics.done }}</strong>
                    <span>已完成</span>
                  </div>
                  <div>
                    <strong class="tabular-nums">{{ statistics.pending }}</strong>
                    <span>待处理</span>
                  </div>
                </div>
              </div>

              <ul class="platform-bars">
                <li v-for="platform in platformSummary" :key="platform.name">
                  <div class="platform-bar-head">
                    <span><i :class="platform.className" />{{ platform.name }}</span>
                    <strong class="tabular-nums">{{ platform.count }} 项待办</strong>
                  </div>
                  <div class="platform-bar-track">
                    <span :class="platform.className" :style="{ width: `${platform.ratio}%` }" />
                  </div>
                </li>
              </ul>
            </template>
            <div v-else class="progress-empty">
              <span class="empty-icon"><NIcon><ClipboardOutline /></NIcon></span>
              <strong>暂无作业数据</strong>
              <p>绑定学习平台后，刷新即可同步作业</p>
            </div>
          </section>
        </aside>
      </div>
    </main>

    <HomeworkCalendarModal v-model:show="calendarVisible" :homeworks="homeworks" :now="now" />
  </div>
</template>

<style scoped>
.home-main {
  width: min(1360px, calc(100% - 48px));
  padding: 34px 0 64px;
}

.workspace-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 32px;
  margin-bottom: 24px;
}

.date-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  padding: 5px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--text-secondary);
  background: var(--surface-card);
  font-size: 12.5px;
  font-weight: 600;
  box-shadow: var(--shadow-xs);
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.workspace-heading h1 {
  margin: 0;
  color: var(--text-strong);
  font-size: clamp(28px, 3vw, 38px);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.9px;
}

.workspace-heading p {
  margin: 8px 0 0;
  color: var(--text-secondary);
  font-size: 14.5px;
}

.workspace-heading p strong {
  color: var(--primary-text);
  font-weight: 700;
}

.workspace-heading p em {
  color: var(--warning-text);
  font-style: normal;
  font-weight: 700;
}

.heading-actions {
  display: grid;
  grid-template-columns: auto auto;
  gap: 8px 10px;
}

.refresh-btn {
  box-shadow: 0 6px 18px -4px rgba(37, 99, 235, 0.42);
}

.updated-time {
  grid-column: 1 / -1;
  justify-self: end;
  color: var(--text-tertiary);
  font-size: 12px;
}

.overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.18fr) minmax(460px, 0.82fr);
  gap: 16px;
  margin-bottom: 20px;
}

.focus-card,
.metric-card,
.task-panel,
.side-card {
  border: 1px solid var(--line);
  background: var(--surface-card);
  box-shadow: var(--shadow);
  backdrop-filter: blur(14px);
}

.focus-card {
  position: relative;
  min-width: 0;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  overflow: hidden;
  border-radius: 20px;
  padding: 20px 24px;
  background: var(--focus-card-bg);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.focus-card::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  background: linear-gradient(180deg, var(--primary), var(--accent-indigo));
}

.focus-card.soon::before {
  background: linear-gradient(180deg, #f59e0b, #ea580c);
}

.focus-card:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-hover);
  border-color: var(--primary-border);
}

.focus-icon {
  width: 48px;
  height: 48px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  color: white;
  font-size: 24px;
  background: linear-gradient(135deg, #3b82f6, #4f46e5);
  box-shadow: 0 8px 18px -4px rgba(37, 99, 235, 0.42);
}

.focus-card.soon .focus-icon {
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  box-shadow: 0 8px 18px -4px rgba(234, 88, 12, 0.42);
}

.focus-copy {
  min-width: 0;
}

.focus-kicker {
  display: inline-block;
  margin-bottom: 4px;
  color: var(--primary-text);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.3px;
}

.focus-card.soon .focus-kicker {
  color: var(--warning-text);
}

.focus-copy a,
.focus-copy > strong {
  max-width: 100%;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-strong);
  font-size: 16.5px;
  font-weight: 750;
  transition: color 0.16s ease;
}

.focus-copy a span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.focus-copy a .external-icon {
  flex: 0 0 auto;
  font-size: 15px;
  opacity: 0.7;
}

.focus-copy a:hover {
  color: var(--primary-text);
}

.focus-copy p {
  margin: 5px 0 0;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.focus-remaining {
  border-radius: 999px;
  padding: 7px 13px;
  color: var(--primary-soft-text);
  background: var(--primary-soft);
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
}

.focus-remaining.soon {
  color: var(--warning-text);
  background: var(--warning-container);
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.metric-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border-radius: 18px;
  padding: 14px 10px;
  text-align: center;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease, background-color 0.18s ease;
}

.metric-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-hover);
}

.metric-card.active {
  border-color: var(--primary-border);
  box-shadow: 0 0 0 2px var(--focus-ring), var(--shadow);
}

.metric-icon {
  width: 30px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  font-size: 16px;
  margin-bottom: 2px;
}

.metric-card.pending .metric-icon { color: var(--primary-text); background: var(--primary-soft); }
.metric-card.soon .metric-icon { color: var(--warning-text); background: var(--warning-container); }
.metric-card.overdue .metric-icon { color: var(--danger-text); background: var(--danger-container); }
.metric-card.done .metric-icon { color: var(--success-text); background: var(--success-container); }

.metric-card strong {
  color: var(--text-strong);
  font-size: 24px;
  font-weight: 800;
  line-height: 1.1;
}

.metric-card.soon strong { color: var(--warning-text); }
.metric-card.overdue strong { color: var(--danger-text); }
.metric-card.done strong { color: var(--success-text); }

.metric-card > span:last-child {
  color: var(--text-tertiary);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 332px;
  align-items: start;
  gap: 20px;
}

.task-panel,
.side-card {
  border-radius: 20px;
}

.task-panel {
  min-width: 0;
  overflow: hidden;
}

.panel-heading {
  min-height: 68px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 22px;
  border-bottom: 1px solid var(--line-soft);
}

.panel-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.panel-heading h2 {
  margin: 0;
  color: var(--text-strong);
  font-size: 18px;
  font-weight: 750;
}

.result-badge {
  padding: 2px 9px;
  border-radius: 999px;
  color: var(--text-secondary);
  background: var(--surface-soft);
  font-size: 12px;
  font-weight: 600;
}

.task-search {
  width: 260px;
}

.task-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 22px;
  border-bottom: 1px solid var(--line-soft);
  background: var(--surface-subtle);
}

.status-tabs {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface-soft);
}

.status-tab {
  height: 31px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 12px;
  border: 0;
  border-radius: 9px;
  color: var(--text-secondary);
  background: transparent;
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
}

.status-tab:hover {
  color: var(--text-strong);
}

.status-tab.active {
  color: var(--primary-text);
  background: var(--surface-card-solid);
  box-shadow: var(--shadow-xs);
}

.status-tab em {
  padding: 1px 6px;
  border-radius: 999px;
  font-style: normal;
  font-size: 11px;
  background: var(--primary-soft);
  color: var(--primary-text);
}

.select-filters {
  display: flex;
  gap: 8px;
}

.filter-select {
  flex: 0 0 auto;
}

.platform-filter { width: 142px; }
.course-filter { width: 186px; }

.desktop-task-list { overflow-x: auto; }
.desktop-task-list table { width: 100%; min-width: 760px; border-collapse: collapse; table-layout: fixed; }
.desktop-task-list .task-col-action { width: 108px; }
.desktop-task-list .task-col-platform { width: 116px; }
.desktop-task-list .task-col-deadline { width: 132px; }
.desktop-task-list .task-col-remaining { width: 158px; }

.desktop-task-list th {
  height: 42px;
  padding: 0 14px;
  color: var(--text-tertiary);
  background: var(--table-head-bg);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.2px;
  text-align: left;
}

.desktop-task-list th:first-child,
.desktop-task-list td:first-child {
  padding-left: 22px;
}

.desktop-task-list th:last-child,
.desktop-task-list td:last-child {
  padding-right: 22px;
}

.desktop-task-list td {
  height: 70px;
  border-top: 1px solid var(--line-soft);
  padding: 10px 14px;
  color: var(--text-secondary);
  font-size: 13px;
}

.desktop-task-list tbody tr {
  transition: background-color 0.16s ease, box-shadow 0.16s ease;
}

.desktop-task-list tbody tr.soon td:first-child {
  box-shadow: inset 3px 0 0 var(--warning-text);
}

.desktop-task-list tbody tr.overdue td:first-child {
  box-shadow: inset 3px 0 0 var(--danger-text);
}

.desktop-task-list tbody tr.completed td:first-child {
  box-shadow: inset 3px 0 0 var(--success-text);
}

.desktop-task-list tbody tr:hover {
  background: var(--surface-hover);
}

.desktop-task-list tbody tr.completed {
  opacity: 0.62;
}

.desktop-task-list tbody tr.completed .task-title-cell a,
.desktop-task-list tbody tr.completed .task-title-cell > strong {
  text-decoration: line-through;
}

.task-title-cell {
  min-width: 0;
  display: grid;
  gap: 4px;
}

.task-title-cell a,
.task-title-cell > strong {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 650;
  transition: color 0.15s ease;
}

.task-title-cell a span,
.task-title-cell > strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-title-cell .row-link-icon {
  flex: 0 0 auto;
  font-size: 13px;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.desktop-task-list tbody tr:hover .row-link-icon {
  opacity: 0.7;
}

.task-title-cell a:hover {
  color: var(--primary-text);
}

.task-title-cell > span {
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform-chip,
.remaining-chip {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  white-space: nowrap;
}

.platform-chip {
  gap: 6px;
  padding: 5px 10px;
  color: var(--neutral-text);
  background: var(--neutral-container);
  font-size: 11.5px;
  font-weight: 650;
}

.platform-chip i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.platform-chip.cqupt { color: var(--primary-text); background: var(--primary-soft); }
.platform-chip.chaoxing { color: var(--danger-text); background: var(--danger-container); }
.platform-chip.yuketang { color: var(--success-text); background: var(--success-container); }

.remaining-chip {
  padding: 5px 10px;
  color: var(--neutral-text);
  background: var(--neutral-container);
  font-size: 11.5px;
  font-weight: 700;
}

.remaining-chip.soon { color: var(--warning-text); background: var(--warning-container); }
.remaining-chip.overdue { color: var(--danger-text); background: var(--danger-container); }
.remaining-chip.done { color: var(--success-text); background: var(--success-container); }

.deadline-cell {
  display: grid;
  gap: 3px;
}

.deadline-cell strong {
  color: var(--text-strong);
  font-size: 12.5px;
  font-weight: 650;
}

.deadline-cell span {
  color: var(--text-tertiary);
  font-size: 11.5px;
}

.complete-btn {
  min-width: 76px;
}

.table-message { height: 290px !important; text-align: center !important; }
.table-message :deep(.n-spin) { margin-right: 8px; vertical-align: middle; }
.empty-table > * { display: block; margin-left: auto; margin-right: auto; }
.empty-table strong { margin-top: 12px; color: var(--text-strong); font-size: 15px; }
.empty-table p { margin-top: 6px; margin-bottom: 16px; color: var(--text-tertiary); font-size: 13px; }
.empty-icon {
  width: 48px;
  height: 48px;
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  color: var(--primary-text);
  background: var(--primary-soft);
  font-size: 24px;
}

.mobile-task-list { display: none; }

.panel-footer {
  min-height: 58px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 22px;
  border-top: 1px solid var(--line-soft);
  color: var(--text-tertiary);
  font-size: 12.5px;
}

.pagination { display: flex; gap: 5px; }

.side-column { display: grid; gap: 20px; }
.side-card { overflow: hidden; padding: 20px; }
.side-card header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.side-card header span { display: block; margin-bottom: 3px; color: var(--primary-text); font-size: 11px; font-weight: 700; letter-spacing: 0.3px; }
.side-card header h2 { margin: 0; color: var(--text-strong); font-size: 17px; font-weight: 750; }

.side-link-btn {
  border: 0;
  border-radius: 8px;
  padding: 5px 10px;
  color: var(--primary-text);
  background: var(--primary-soft);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.side-link-btn:hover {
  background: var(--primary-soft-hover);
}

.upcoming-list {
  display: grid;
  margin-top: 16px;
}

.upcoming-list article {
  position: relative;
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr);
  gap: 12px;
  padding-bottom: 16px;
}

.upcoming-list article:last-child {
  padding-bottom: 2px;
}

.timeline-rail {
  position: relative;
  display: flex;
  justify-content: center;
  padding-top: 4px;
}

.upcoming-list article:not(:last-child) .timeline-rail::after {
  content: '';
  position: absolute;
  top: 16px;
  bottom: -16px;
  width: 2px;
  background: var(--line);
}

.timeline-rail i {
  position: relative;
  z-index: 1;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  box-shadow: 0 0 0 3px var(--surface-card-solid);
}

.timeline-rail i.cqupt,
.platform-bars i.cqupt,
.platform-bar-track span.cqupt { background: #2563eb; }

.timeline-rail i.chaoxing,
.platform-bars i.chaoxing,
.platform-bar-track span.chaoxing { background: #e11d48; }

.timeline-rail i.yuketang,
.platform-bars i.yuketang,
.platform-bar-track span.yuketang { background: #059669; }

.timeline-content {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.timeline-meta time {
  color: var(--text-tertiary);
  font-size: 11.5px;
  font-weight: 600;
}

.timeline-content a,
.timeline-content strong {
  overflow: hidden;
  color: var(--text-strong);
  font-size: 13px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.15s ease;
}

.timeline-content a:hover {
  color: var(--primary-text);
}

.timeline-content span {
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.side-empty {
  min-height: 196px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  text-align: center;
}

.side-empty-icon {
  width: 46px;
  height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
  border-radius: 14px;
  color: var(--success-text);
  background: var(--success-container);
  font-size: 26px;
}

.side-empty strong {
  color: var(--text-strong);
  font-size: 13.5px;
}

.side-empty span {
  margin-top: 4px;
  color: var(--text-tertiary);
  font-size: 12px;
}

.progress-ring-row {
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 18px 0;
  padding: 14px;
  border: 1px solid var(--line-soft);
  border-radius: 16px;
  background: var(--surface-subtle);
}

.ring-wrapper {
  position: relative;
  width: 82px;
  height: 82px;
  flex: 0 0 82px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.progress-ring-svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.ring-track {
  fill: none;
  stroke: var(--neutral-container);
  stroke-width: 8;
}

.ring-fill {
  fill: none;
  stroke: url(#ddlProgressGrad);
  stroke-width: 8;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}

.ring-value {
  position: absolute;
  color: var(--text-strong);
  font-size: 17px;
  font-weight: 800;
}

.progress-stats {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.progress-stats div {
  display: grid;
  gap: 2px;
}

.progress-stats strong {
  color: var(--text-strong);
  font-size: 20px;
  font-weight: 800;
}

.progress-stats span {
  color: var(--text-tertiary);
  font-size: 12px;
}

.platform-bars {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.platform-bar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 12.5px;
}

.platform-bar-head span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--text-secondary);
  font-weight: 600;
}

.platform-bar-head i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.platform-bar-head strong {
  color: var(--text-strong);
  font-size: 12px;
  font-weight: 650;
}

.platform-bar-track {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--neutral-container);
}

.platform-bar-track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  transition: width 0.4s ease;
}

.progress-empty {
  min-height: 188px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  text-align: center;
}

.progress-empty > strong {
  margin-top: 10px;
  color: var(--text-strong);
  font-size: 13.5px;
}

.progress-empty > p {
  margin: 5px 0 0;
  color: var(--text-tertiary);
  font-size: 12px;
}

@media (max-width: 1140px) {
  .overview-grid { grid-template-columns: 1fr; }
  .workspace-grid { grid-template-columns: 1fr; }
  .side-column { grid-template-columns: 1fr 1fr; }
}

@media (max-width: 820px) {
  .home-main { width: min(100% - 28px, 1360px); padding-top: 24px; }
  .workspace-heading { align-items: flex-start; }
  .metric-grid { grid-template-columns: repeat(2, 1fr); }
  .task-toolbar { align-items: stretch; flex-direction: column; }
  .status-tabs { overflow-x: auto; }
  .filter-select { flex: 1; width: auto; }
  .desktop-task-list table { min-width: 720px; }
  .side-column { grid-template-columns: 1fr; }
}

@media (max-width: 640px) {
  .home-main { width: min(100% - 20px, 1360px); padding: 20px 0 42px; }
  .workspace-heading { flex-direction: column; gap: 16px; }
  .workspace-heading h1 { font-size: 28px; }
  .heading-actions { width: 100%; }
  .updated-time { justify-self: center; }
  .overview-grid { gap: 12px; }
  .focus-card { grid-template-columns: auto minmax(0, 1fr); padding: 16px; }
  .focus-remaining { grid-column: 2; justify-self: start; }
  .metric-grid { gap: 8px; }
  .metric-card { padding: 12px 10px; }
  .metric-card strong { font-size: 22px; }
  .workspace-grid,
  .side-column { gap: 14px; }
  .side-column { display: contents; }
  .upcoming-card { order: -1; }
  .panel-heading { align-items: stretch; flex-direction: column; padding: 16px; }
  .task-search { width: 100%; }
  .task-toolbar { padding: 10px 12px 12px; }
  .select-filters { display: grid; grid-template-columns: 1fr 1fr; }
  .desktop-task-list { display: none; }
  .mobile-task-list { width: 100%; min-width: 0; display: grid; gap: 10px; overflow: hidden; padding: 12px; background: var(--mobile-list-bg); }
  .mobile-task-list article { width: 100%; min-width: 0; max-width: 100%; border: 1px solid var(--line); border-left: 3px solid var(--primary); border-radius: 14px; padding: 14px; background: var(--surface-elevated); box-shadow: var(--shadow-xs); }
  .mobile-task-list article.soon { border-left-color: var(--warning-text); }
  .mobile-task-list article.overdue { border-left-color: var(--danger-text); }
  .mobile-task-list article.completed { border-left-color: var(--success-text); opacity: 0.65; }
  .mobile-task-list article > * { min-width: 0; }
  .mobile-task-head { min-width: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 10px; margin-bottom: 10px; }
  .mobile-task-head .platform-chip { flex: 0 0 auto; }
  .mobile-task-head .remaining-chip { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
  .mobile-task-title { display: -webkit-box; overflow: hidden; color: var(--text-strong); font-size: 14.5px; font-weight: 700; line-height: 1.45; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .mobile-task-list article.completed .mobile-task-title { text-decoration: line-through; }
  .mobile-task-list article > p { margin: 4px 0 12px; overflow: hidden; color: var(--text-tertiary); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
  .mobile-task-list article footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 10px; border-top: 1px solid var(--line-soft); }
  .mobile-task-list article footer > span { display: inline-flex; align-items: center; gap: 5px; color: var(--text-secondary); font-size: 12px; }
  .mobile-loading,
  .mobile-empty { padding: 48px 16px; text-align: center; color: var(--text-secondary); }
  .mobile-empty { display: flex; flex-direction: column; align-items: center; }
  .mobile-empty strong { margin-top: 12px; color: var(--text-strong); font-size: 15px; }
  .mobile-empty p { margin: 6px 0 14px; color: var(--text-tertiary); font-size: 12.5px; }
  .panel-footer { flex-direction: column; gap: 10px; padding: 14px 16px; }
}
</style>
