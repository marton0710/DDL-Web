import { CalendarCheck2 } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useSession } from '@/hooks/useSession'
import { cn } from '@/lib/utils'

const navigation = [
  { to: '/home', label: '作业' },
  { to: '/profile', label: '我的' },
  { to: '/about', label: '关于' },
]

export function MainLayout() {
  const { displayName } = useSession()

  return (
    <div className="min-h-svh bg-muted/10">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-background px-4 py-3">
        <Link to="/home" aria-label="聚合截止线首页" className="flex items-center gap-2 font-semibold">
          <CalendarCheck2 className="size-5" />
          聚合截止线
        </Link>
        <nav className="order-last flex w-full gap-1 sm:order-none sm:w-auto" aria-label="主导航">
          {navigation.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => cn(
                'flex-1 rounded-md px-3 py-1.5 text-center text-sm whitespace-nowrap',
                isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted',
              )}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          <Link to="/profile" className="max-w-24 truncate text-sm text-muted-foreground hover:text-foreground sm:max-w-48">
            {displayName || '个人中心'}
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl p-4">
        <Outlet />
      </main>
    </div>
  )
}
