import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { isAuthenticationError } from '@/api/client'
import { useSession } from './useSession'

export function useAuthenticationError() {
  const navigate = useNavigate()
  const { clearSession } = useSession()

  return useCallback((error: unknown) => {
    if (!isAuthenticationError(error)) return false
    clearSession()
    void navigate('/login', { replace: true })
    return true
  }, [clearSession, navigate])
}
