import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

const storageKey = 'ddl-web.display-name'
const SessionContext = createContext<{
  displayName: string
  setDisplayName: (name: string) => void
  clearSession: () => void
} | null>(null)

function readDisplayName() {
  try {
    return sessionStorage.getItem(storageKey) ?? ''
  } catch {
    return ''
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [displayName, setName] = useState(readDisplayName)
  const setDisplayName = useCallback((name: string) => {
    const next = name.trim()
    setName(next)
    try {
      if (next) sessionStorage.setItem(storageKey, next)
      else sessionStorage.removeItem(storageKey)
    } catch {
      // 禁用浏览器存储时仍在当前页面保留用户名。
    }
  }, [])
  const clearSession = useCallback(() => setDisplayName(''), [setDisplayName])

  return (
    <SessionContext value={{ displayName, setDisplayName, clearSession }}>
      {children}
    </SessionContext>
  )
}

export function useSession() {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession 需要 SessionProvider')
  return session
}
