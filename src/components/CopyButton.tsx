import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function CopyButton({ label, onClick, disabled }: {
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <Copy />
    </Button>
  )
}
