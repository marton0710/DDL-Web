import type { Homework, PlatformName } from '../api/types'
import { getHomeworkState, isInCurrentWeek, parseDeadline } from '../utils/homework'
import type { PlatformFilter } from './platform'

export const statusOptions = [
  { value: 'pending', label: '待完成' },
  { value: 'soon', label: '24 小时内' },
  { value: 'overdue', label: '已逾期' },
  { value: 'done', label: '已完成' },
  { value: 'all', label: '全部' },
] as const

export interface Filters {
  status: typeof statusOptions[number]['value']
  platform: PlatformFilter
  course: string
  keyword: string
}

export function getOverview(homeworks: Homework[], now: number) {
  const counts = { all: homeworks.length, pending: 0, soon: 0, overdue: 0, done: 0 }
  const platformCounts = new Map<PlatformName, number>()
  const courses = new Set<string>()
  const tasks = homeworks.map((item, index) => {
    const state = getHomeworkState(item, now)
    const date = parseDeadline(item.deadline)
    if (item.course_name) courses.add(item.course_name)
    if (item.done) {
      counts.done++
    } else {
      counts.pending++
      if (state === 'soon' || state === 'overdue') counts[state]++
      platformCounts.set(item.platform, (platformCounts.get(item.platform) ?? 0) + 1)
    }

    // 依次展示未截止、已逾期、无截止日期和已完成。已完成按截止时间倒序，无日期的排在最后。
    const group = item.done ? 3 : !date ? 2 : state === 'overdue' ? 1 : 0
    const order = date ? date.getTime() * (item.done ? -1 : 1) : Number.MAX_SAFE_INTEGER
    return { ...item, key: item.id ?? `untracked-${index}`, state, date, group, order }
  }).sort((a, b) => a.group - b.group || a.order - b.order)

  const upcoming = tasks.filter((task) => task.group === 0)
  const today = new Date(now)
  return {
    tasks,
    counts,
    platformCounts,
    courses: [...courses].sort((a, b) => a.localeCompare(b, 'zh-CN')),
    priority: upcoming[0],
    timeline: upcoming.filter((task) => isInCurrentWeek(task, today)).slice(0, 5),
  }
}

export type Overview = ReturnType<typeof getOverview>
export type Task = Overview['tasks'][number]

export function filterTasks(tasks: Task[], { status, platform, course, keyword }: Filters) {
  const query = keyword.trim().toLocaleLowerCase('zh-CN')
  return tasks.filter((item) => {
    if (platform !== 'all' && item.platform !== platform) return false
    if (course !== 'all' && item.course_name !== course) return false
    if (query && !`${item.title} ${item.course_name}`.toLocaleLowerCase('zh-CN').includes(query)) return false
    return status === 'pending' ? !item.done : status === 'all' || item.state === status
  })
}
