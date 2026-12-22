import { useMemo, useState, type ReactElement } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { formatTimelineTime } from '@/utils/homework'
import { Remaining, TaskTitle } from './TaskDetails'
import type { Task } from '@/domain/homework'

const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

function dateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function calendarData(tasks: Task[], today: Date) {
  const dated = tasks
    .filter((task): task is Task & { date: Date } => task.date !== null)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
  const days = new Map<string, Task[]>()
  for (const task of dated) {
    const key = dateKey(task.date)
    const entries = days.get(key) ?? []
    entries.push(task)
    days.set(key, entries)
  }

  const hasThisMonth = dated.some(({ date }) => (
    date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth()
  ))
  const initialDate = hasThisMonth
    ? today
    : dated.find((task) => !task.done && task.date >= today)?.date ?? dated[dated.length - 1]?.date ?? today
  return { days, initialDate }
}

interface CalendarProps {
  tasks: Task[]
  now: number
}

export function HomeworkCalendar({ children, ...props }: CalendarProps & { children: ReactElement }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>作业日历</DialogTitle>
          <DialogDescription className="sr-only">按截止日期查看全部平台的作业</DialogDescription>
        </DialogHeader>
        <CalendarMonth {...props} />
      </DialogContent>
    </Dialog>
  )
}

function CalendarMonth({ tasks, now }: CalendarProps) {
  const { days, initialDate } = useMemo(() => calendarData(tasks, new Date(now)), [tasks, now])
  const [selected, setSelected] = useState(initialDate)
  const year = selected.getFullYear()
  const month = selected.getMonth()
  const mondayOffset = (new Date(year, month, 1).getDay() + 6) % 7
  const selectedKey = dateKey(selected)
  const selectedTasks = days.get(selectedKey) ?? []
  const todayKey = dateKey(new Date(now))

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold tabular-nums">{year} 年 {month + 1} 月</h2>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="上个月" onClick={() => setSelected(new Date(year, month - 1, 1))}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSelected(new Date(now))}>今天</Button>
          <Button variant="ghost" size="icon-sm" aria-label="下个月" onClick={() => setSelected(new Date(year, month + 1, 1))}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border bg-border">
        {weekdays.map((day) => (
          <span key={day} className="bg-muted py-2 text-center text-xs text-muted-foreground">{day}</span>
        ))}
        {Array.from({ length: 42 }, (_, index) => {
          const date = new Date(year, month, index + 1 - mondayOffset)
          const key = dateKey(date)
          const items = days.get(key) ?? []
          return (
            <Button
              key={key}
              variant="ghost"
              className={cn(
                'h-14 min-w-0 flex-col items-stretch justify-start gap-0.5 rounded-none border-0 bg-popover p-1 text-xs focus-visible:z-10 sm:h-20 sm:px-2 sm:text-left',
                date.getMonth() !== month && 'text-muted-foreground',
                key === selectedKey && 'bg-muted ring-1 ring-foreground ring-inset',
              )}
              aria-label={`${key}，${items.length} 项作业`}
              aria-pressed={key === selectedKey}
              aria-current={key === todayKey ? 'date' : undefined}
              onClick={() => setSelected(date)}
            >
              <span className="flex items-center justify-center gap-1 sm:justify-between">
                <span className={cn('grid size-5 place-items-center rounded-full', key === todayKey && 'bg-primary text-primary-foreground')}>
                  {date.getDate()}
                </span>
                {items.length > 2 && <span className="hidden text-muted-foreground sm:inline">+{items.length - 2}</span>}
              </span>
              {items.length > 0 && <span className="truncate text-center sm:hidden">{items.length}项</span>}
              {items.slice(0, 2).map((task) => (
                <span
                  key={task.key}
                  title={task.title}
                  className={cn(
                    'hidden truncate font-normal sm:block',
                    task.done && 'text-muted-foreground line-through',
                    task.state === 'overdue' && 'text-destructive',
                    task.state === 'soon' && 'text-amber-700 dark:text-amber-400',
                  )}
                >
                  {formatTimelineTime(task.deadline)} {task.title}
                </span>
              ))}
            </Button>
          )
        })}
      </div>
      <section aria-live="polite" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-medium">
            {selected.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}
          </h3>
          <Badge variant="secondary">{selectedTasks.length} 项作业</Badge>
        </div>
        {selectedTasks.length === 0 && <p className="text-muted-foreground">当天没有截止作业</p>}
        <ul className="divide-y">
          {selectedTasks.map((task) => (
            <li key={task.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0 flex-1 basis-44">
                <TaskTitle task={task} />
                <p className="mt-1 text-xs wrap-anywhere text-muted-foreground">
                  {formatTimelineTime(task.deadline)} · {task.course_name || '未分类课程'} · {task.platform}
                </p>
              </div>
              <Remaining task={task} now={now} />
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
