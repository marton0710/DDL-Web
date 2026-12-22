import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CalendarDays, LoaderCircle, RefreshCw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/api/client'
import { homeworkApi } from '@/api/homework'
import type { HomeworkResponse } from '@/api/types'
import { HomeworkCalendar } from '@/components/home/HomeworkCalendar'
import { HomeworkSummary, PriorityHomework } from '@/components/home/HomeworkSummary'
import { TaskList } from '@/components/home/TaskList'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { filterTasks, getOverview, statusOptions, type Filters, type Task } from '@/domain/homework'
import { PLATFORM_OPTIONS, type PlatformFilter } from '@/domain/platform'
import { useAuthenticationError } from '@/hooks/useAuthenticationError'
import { useCurrentTime } from '@/hooks/useCurrentTime'
import { cn } from '@/lib/utils'
import { formatUpdatedAt } from '@/utils/homework'

const allTasks: Filters = { status: 'all', platform: 'all', course: 'all', keyword: '' }
const dateLabel = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })

export default function HomePage() {
  const now = useCurrentTime()
  const handleAuthenticationError = useAuthenticationError()
  const [snapshot, setSnapshot] = useState<HomeworkResponse | null>(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [updating, setUpdating] = useState<string[]>([])
  const [filters, setFilters] = useState<Filters>({ ...allTasks, status: 'pending' })
  const [page, setPage] = useState(1)
  const overview = useMemo(() => getOverview(snapshot?.homeworks ?? [], now), [snapshot, now])
  const hasTasks = overview.counts.all > 0
  const { platform, course, status, keyword } = filters
  const busy = loading || refreshing
  const refreshDisabled = busy || updating.length > 0
  const taskActions = { busy, updating, onToggle: toggleTask }

  function updateFilters(changes: Partial<Filters>) {
    setFilters((current) => ({ ...current, ...changes }))
    setPage(1)
  }

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setLoadError('')
    try {
      const result = await homeworkApi.getHomeworks(signal)
      if (signal?.aborted) return false
      setSnapshot(result)
      setPage(1)
      setFilters((current) => (
        current.course === 'all' || result.homeworks.some((item) => item.course_name === current.course)
          ? current : { ...current, course: 'all' }
      ))
      return true
    } catch (error) {
      if (!signal?.aborted && !handleAuthenticationError(error)) {
        setLoadError(`作业列表加载失败：${getApiErrorMessage(error, '请稍后重试')}`)
      }
      return false
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [handleAuthenticationError])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  async function refresh() {
    const target = platform === 'all' ? '全部平台' : platform
    setRefreshing(true)
    try {
      const warnings = await homeworkApi.refresh(platform)
      warnings.forEach((warning) => toast.warning(`平台刷新失败：${warning}`))
      const loaded = await load()
      if (loaded && !warnings.length) toast.success(`${target}作业已刷新`)
    } catch (error) {
      if (!handleAuthenticationError(error)) {
        toast.error(`${target}作业刷新失败：${getApiErrorMessage(error, '请稍后重试')}`)
      }
    } finally {
      setRefreshing(false)
    }
  }

  async function toggleTask({ id, done }: Task) {
    if (!id) return
    setUpdating((current) => [...current, id])
    try {
      await homeworkApi.setCompleted(id, !done)
      setSnapshot((current) => current && ({
        ...current,
        homeworks: current.homeworks.map((item) => item.id === id ? { ...item, done: !done } : item),
      }))
    } catch (error) {
      if (!handleAuthenticationError(error)) toast.error(getApiErrorMessage(error, '更新完成状态失败'))
    } finally {
      setUpdating((current) => current.filter((value) => value !== id))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-3">
            <h1 className="text-xl font-semibold">作业总览</h1>
            <span className="text-xs text-muted-foreground">{dateLabel.format(now)}</span>
          </div>
          {snapshot && (
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              全局最近刷新：{formatUpdatedAt(snapshot.last_refresh_time)}
            </p>
          )}
        </div>
        {snapshot && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <HomeworkCalendar tasks={overview.tasks} now={now}>
              <Button variant="outline"><CalendarDays />日历视图</Button>
            </HomeworkCalendar>
            <Button disabled={refreshDisabled} aria-busy={refreshing} onClick={refresh}>
              <RefreshCw className={cn(refreshing && 'animate-spin')} />
              {refreshing ? '正在刷新' : `刷新${platform === 'all' ? '作业' : platform}`}
            </Button>
          </div>
        )}
      </header>

      {loadError && (
        <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-2">
          <AlertTitle className="wrap-anywhere">{loadError}</AlertTitle>
          <Button size="sm" variant="outline" disabled={refreshDisabled} onClick={() => void load()}>重试</Button>
        </Alert>
      )}
      {!snapshot && loading && (
        <div role="status" className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" /> 正在加载作业…
        </div>
      )}
      {snapshot && (
        <div className={cn('grid items-start gap-4', hasTasks && 'lg:grid-cols-[minmax(0,1fr)_16rem]')}>
          <PriorityHomework task={overview.priority} now={now} actions={taskActions} />
          <Tabs
            value={status}
            onValueChange={(value) => updateFilters({ status: value as Filters['status'] })}
            className="min-w-0 gap-3"
          >
            <TabsList aria-label="任务状态筛选" className="grid w-full grid-cols-5 group-data-horizontal/tabs:h-auto">
              {statusOptions.map(({ value, label }) => (
                <TabsTrigger key={value} value={value} className="min-w-0 flex-col gap-0 px-0 py-1.5 text-xs sm:flex-row sm:gap-2 sm:text-sm">
                  {label}
                  <span className="tabular-nums">{overview.counts[value]}</span>
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value={status}>
              <Card className="gap-0 py-0">
                <CardHeader className="grid-cols-2 gap-2 border-b py-4 sm:grid-cols-[minmax(0,1fr)_8rem_11rem]">
                  <div className="relative col-span-2 sm:col-span-1">
                    <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
                    <Input
                      type="search"
                      aria-label="搜索作业或课程"
                      placeholder="搜索作业或课程…"
                      className="pl-8"
                      value={keyword}
                      onChange={(event) => updateFilters({ keyword: event.target.value })}
                    />
                  </div>
                  <Select value={platform} onValueChange={(value) => updateFilters({ platform: value as PlatformFilter })}>
                    <SelectTrigger aria-label="选择平台" className="w-full min-w-0"><SelectValue /></SelectTrigger>
                    <SelectContent position="popper" align="start" className="w-(--radix-select-trigger-width) min-w-0">
                      {PLATFORM_OPTIONS.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Select value={course} onValueChange={(value) => updateFilters({ course: value })}>
                    <SelectTrigger aria-label="选择课程" className="w-full min-w-0"><SelectValue /></SelectTrigger>
                    <SelectContent
                      position="popper"
                      align="end"
                      className="w-max min-w-(--radix-select-trigger-width) max-w-(--radix-select-content-available-width)"
                    >
                      <SelectItem value="all">全部课程</SelectItem>
                      {overview.courses.map((name) => (
                        <SelectItem key={name} value={name} className="wrap-anywhere whitespace-normal">{name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardHeader>
                {hasTasks ? (
                  <TaskList
                    tasks={filterTasks(overview.tasks, filters)}
                    now={now}
                    page={page}
                    onPageChange={setPage}
                    actions={taskActions}
                    onReset={() => updateFilters(allTasks)}
                  />
                ) : (
                  <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                    <h2 className="font-medium">还没有同步到作业</h2>
                    <p className="text-muted-foreground">先绑定学习平台，再刷新作业。</p>
                    <Button asChild variant="outline" size="sm"><Link to="/profile">去绑定平台</Link></Button>
                  </CardContent>
                )}
              </Card>
            </TabsContent>
          </Tabs>
          {hasTasks && <HomeworkSummary overview={overview} now={now} />}
        </div>
      )}
    </div>
  )
}
