import { lazy, Suspense, useEffect } from 'react'
import { useTheme } from 'next-themes'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { MainLayout } from '@/components/MainLayout'

const LoginPage = lazy(() => import('@/pages/LoginPage'))
const HomePage = lazy(() => import('@/pages/HomePage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage'))
const AboutPage = lazy(() => import('@/pages/AboutPage'))

export default function App() {
  const { resolvedTheme } = useTheme()
  const { pathname } = useLocation()

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  return (
    <>
      <Toaster richColors position="top-center" theme={resolvedTheme === 'dark' ? 'dark' : 'light'} />
      <Suspense fallback={<p role="status" className="p-8 text-center text-sm text-muted-foreground">正在加载…</p>}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<MainLayout />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/about" element={<AboutPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </>
  )
}
