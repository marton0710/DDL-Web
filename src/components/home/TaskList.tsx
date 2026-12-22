import { Check, ChevronLeft, ChevronRight, LoaderCircle, Undo2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardContent, CardFooter } from '@/components/ui/card'
import { Deadline, Remaining, TaskTitle } from './TaskDetails'
import type { Task } from '@/domain/homework'

const pageSize = 10

interface TaskListProps {
  tasks: Task[]
  now: number
  page: number
  onPageChange: (value: number) => void
  busy: boolean
  updating: string[]
  onToggle: (task: Task) => void
  onReset: () => void
}

export function TaskList({ tasks, now, page, onPageChange, busy, updating, onToggle, onReset }: TaskListProps) {
  if (!tasks.length) {
    return (
      <CardContent className="flex flex-col items-center gap-3 py-8">
        <p className="text-muted-foreground">没有符合条件的作业</p>
        <Button variant="outline" size="sm" onClick={onReset}>清除筛选</Button>
      </CardContent>
    )
  }

  const totalPages = Math.ceil(tasks.length / pageSize)
  const current = Math.min(page, totalPages)
  const start = (current - 1) * pageSize
  const firstPage = Math.max(1, Math.min(current - 2, totalPages - 4))

  return (
    <>
      <CardContent className="divide-y p-0">
        {tasks.slice(start, start + pageSize).map((task) => {
          const saving = !!task.id && updating.includes(task.id)
          return (
            <article
              key={task.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-4 sm:grid-cols-[minmax(0,1fr)_9rem_5.5rem] sm:gap-x-4"
            >
              <div className="min-w-0">
                <TaskTitle task={task} />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary">{task.platform}</Badge>
                  <span className="text-xs wrap-anywhere text-muted-foreground">{task.course_name || '未分类课程'}</span>
                </div>
              </div>
              <div className="col-span-2 row-start-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 sm:col-span-1 sm:row-start-auto sm:flex-col sm:items-end">
                <Deadline task={task} />
                <Remaining task={task} now={now} />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="col-start-2 row-start-1 justify-self-end sm:col-start-3"
                aria-label={`${task.done ? '撤销完成' : '标记完成'}：${task.title}`}
                aria-busy={saving}
                disabled={busy || !task.id || saving}
                onClick={() => onToggle(task)}
              >
                {saving ? <LoaderCircle className="animate-spin" /> : task.done ? <Undo2 /> : <Check />}
                {task.done ? '撤销完成' : '完成'}
              </Button>
            </article>
          )
        })}
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-2 py-3">
        <span className="text-xs text-muted-foreground tabular-nums">第 {current} / {totalPages} 页 · 共 {tasks.length} 项</span>
        {totalPages > 1 && (
          <nav aria-label="作业分页" className="flex gap-1">
            <Button size="icon-sm" variant="outline" aria-label="上一页" disabled={current === 1} onClick={() => onPageChange(current - 1)}>
              <ChevronLeft />
            </Button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => firstPage + i).map((value) => (
              <Button
                key={value}
                size="icon-sm"
                variant={value === current ? 'default' : 'ghost'}
                aria-label={`第 ${value} 页`}
                aria-current={value === current ? 'page' : undefined}
                onClick={() => onPageChange(value)}
              >
                {value}
              </Button>
            ))}
            <Button size="icon-sm" variant="outline" aria-label="下一页" disabled={current === totalPages} onClick={() => onPageChange(current + 1)}>
              <ChevronRight />
            </Button>
          </nav>
        )}
      </CardFooter>
    </>
  )
}
