import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

export function BrandLogo({ className }: { className?: string }) {
  const { resolvedTheme } = useTheme()
  const src = resolvedTheme === 'dark' ? 'logo-lockup-header.png' : 'logo-lockup.png'

  return (
    <span className={cn('block aspect-4/1 w-32 overflow-hidden', className)}>
      <img
        src={`/assets/brand/${src}`}
        alt="聚合截止线"
        className="size-full scale-125 object-cover dark:-translate-x-0.5"
      />
    </span>
  )
}
