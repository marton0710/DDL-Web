import { useEffect, useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

type InlineConfirmButtonProps = Pick<ComponentProps<typeof Button>, 'className' | 'size' | 'disabled'> & {
  label: string
  confirmLabel: string
  subject: string
  loading?: boolean
  onConfirm: () => void
}

export function InlineConfirmButton({
  label, confirmLabel, subject, loading, disabled, onConfirm, size = 'sm', className,
}: InlineConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false)
  const text = confirming ? confirmLabel : label

  useEffect(() => {
    if (!confirming) return
    // 在 Radix 弹窗之前处理 Escape，第一次按下只取消行内确认。
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setConfirming(false)
    }
    window.addEventListener('keydown', cancel, true)
    return () => window.removeEventListener('keydown', cancel, true)
  }, [confirming])

  return (
    <Button
      type="button"
      variant="destructive"
      size={size}
      className={className}
      disabled={disabled || loading}
      aria-busy={loading}
      aria-label={text + ' ' + subject}
      onClick={(event) => {
        if (confirming) {
          setConfirming(false)
          onConfirm()
        } else {
          event.currentTarget.focus({ preventScroll: true })
          setConfirming(true)
        }
      }}
      onBlur={() => setConfirming(false)}
    >
      {loading ? '处理中…' : text}
    </Button>
  )
}
