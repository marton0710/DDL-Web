import { useRef, type ReactNode, type Ref } from 'react'

export function useRowActions() {
  const actionsRef = useRef<HTMLDivElement>(null)

  function restoreFocus() {
    // 绑定或解绑会替换触发按钮，仅在焦点丢失时移回当前行。
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) {
        actionsRef.current?.querySelector('button')?.focus({ preventScroll: true })
      }
    })
  }

  return { actionsRef, restoreFocus }
}

export function SettingsRow({ icon, title, description, actionsRef, children }: {
  icon: ReactNode
  title: string
  description: ReactNode
  actionsRef?: Ref<HTMLDivElement>
  children: ReactNode
}) {
  return (
    <div className="flex min-h-20 items-center gap-3 px-4 py-2.5">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted font-medium [&_svg]:size-4">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-medium">{title}</div>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      <div ref={actionsRef} className="flex gap-2">{children}</div>
    </div>
  )
}
