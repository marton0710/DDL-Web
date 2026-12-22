import { CalendarDays } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PLATFORM_META } from '@/domain/platform'
import { cn } from '@/lib/utils'
import { formatTimelineDate, formatTimelineTime } from '@/utils/homework'
import { HomeworkCalendar } from './HomeworkCalendar'
import { Deadline, Remaining, TaskTitle } from './TaskDetails'
import type { Overview } from '@/domain/homework'

const progressClass = 'w-full appearance-none overflow-hidden rounded-full bg-muted [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-current [&::-moz-progress-bar]:bg-current'

interface SummaryProps {
  overview: Overview
  now: number
}

export function HomeworkSummary({ overview, now }: SummaryProps) {
  const { counts, platformCounts, priority, timeline } = overview
  const completion = Math.round(counts.done * 100 / counts.all)

  return (
    <aside className="grid min-w-0 items-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
      <Card className="min-w-0">
        <CardHeader className="items-center">
          <CardTitle>本周时间线</CardTitle>
          <CardAction>
            <HomeworkCalendar tasks={overview.tasks} now={now}>
              <Button variant="ghost" size="icon-xs" aria-label="查看完整日历"><CalendarDays /></Button>
            </HomeworkCalendar>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!timeline.length && <p className="text-sm text-muted-foreground">本周暂无待截止作业</p>}
          {priority && (
            <div className="flex flex-col items-start gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">优先关注</Badge>
                <Remaining task={priority} now={now} />
              </div>
              <TaskTitle task={priority} compact />
              <p className="w-full truncate text-xs text-muted-foreground">{priority.course_name || priority.platform}</p>
              <Deadline task={priority} />
            </div>
          )}
          {timeline.length > 1 && (
            <ol className="space-y-3 border-l pl-3">
              {timeline.slice(1).map((task) => (
                <li key={task.key} className="relative flex flex-col gap-1">
                  <span className="absolute top-1 -left-4 size-2 rounded-full bg-muted-foreground" />
                  <time className="text-xs text-muted-foreground tabular-nums">
                    {formatTimelineDate(task.deadline)} {formatTimelineTime(task.deadline)}
                  </time>
                  <TaskTitle task={task} compact />
                  <p className="truncate text-xs text-muted-foreground">{task.course_name || task.platform}</p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="items-center">
          <CardTitle>完成进度</CardTitle>
          <CardAction><Badge variant="secondary" className="tabular-nums">{completion}%</Badge></CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-xs tabular-nums">
          <div className="flex flex-col gap-2">
            <div className="flex justify-between">
              <span>已完成 {counts.done} / {counts.all} 项</span>
              <span className="text-muted-foreground">待完成 {counts.pending} 项</span>
            </div>
            <progress aria-label="全部作业完成进度" value={completion} max={100} className={cn(progressClass, 'h-2 text-primary')} />
          </div>
          <ul className="space-y-3 border-t pt-3">
            {PLATFORM_META.map(({ name }) => {
              const count = platformCounts.get(name) ?? 0
              return (
                <li key={name} className="flex flex-col gap-1.5">
                  <div className="flex justify-between">
                    <span>{name}</span>
                    <span className="text-muted-foreground">{count} 项待办</span>
                  </div>
                  <progress aria-label={`${name}待办占比`} value={count} max={counts.pending || 1} className={cn(progressClass, 'h-1.5 text-muted-foreground')} />
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>
    </aside>
  )
}
