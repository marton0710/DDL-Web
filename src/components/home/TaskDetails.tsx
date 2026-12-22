import { Check, ExternalLink, LoaderCircle, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatDeadlineDate, formatRemaining, formatTimelineTime } from '@/utils/homework'
import type { Task } from '@/domain/homework'

export interface TaskActions {
  busy: boolean
  updating: string[]
  onToggle: (task: Task) => void
}

export function TaskCompletionButton({ task, actions, className }: {
  task: Task
  actions: TaskActions
  className?: string
}) {
  const saving = !!task.id && actions.updating.includes(task.id)
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      aria-label={`${task.done ? '撤销完成' : '标记完成'}：${task.title}`}
      aria-busy={saving}
      disabled={actions.busy || !task.id || saving}
      onClick={() => actions.onToggle(task)}
    >
      {saving ? <LoaderCircle className="animate-spin" /> : task.done ? <Undo2 /> : <Check />}
      {task.done ? '撤销完成' : '完成'}
    </Button>
  )
}

export function TaskTitle({ task, compact }: { task: Task; compact?: boolean }) {
  const title = (
    <span
      title={task.title}
      className={cn('min-w-0 font-medium wrap-anywhere', compact && 'line-clamp-2', task.done && 'text-muted-foreground line-through')}
    >
      {task.title}
    </span>
  )
  return task.url ? (
    <a href={task.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-start gap-1 align-top hover:underline">
      {title}
      <ExternalLink aria-hidden className="mt-1 size-3 shrink-0 text-muted-foreground" />
    </a>
  ) : title
}

export function Deadline({ task }: { task: Task }) {
  return (
    <time dateTime={task.date?.toISOString()} className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {formatDeadlineDate(task.deadline)} {task.date && formatTimelineTime(task.deadline)}
    </time>
  )
}

export function Remaining({ task, now }: { task: Task; now: number }) {
  return (
    <span className={cn(
      'text-xs font-medium tabular-nums',
      task.state === 'overdue' && 'text-destructive',
      task.state === 'soon' && 'text-amber-700 dark:text-amber-400',
      task.done && 'text-emerald-700 dark:text-emerald-400',
    )}>
      {task.date && !task.done && task.state !== 'overdue' && '剩余 '}
      {formatRemaining(task, now)}
    </span>
  )
}
