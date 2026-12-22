import { useState } from 'react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/api/client'
import { useAuthenticationError } from '@/hooks/useAuthenticationError'

export function useProfileAction() {
  const [saving, setSaving] = useState(false)
  const handleUnauthorized = useAuthenticationError()

  async function run(request: () => Promise<void>, success: string, failure: string) {
    if (saving) return false
    setSaving(true)
    try {
      await request()
      toast.success(success)
      return true
    } catch (error) {
      if (!handleUnauthorized(error)) toast.error(getApiErrorMessage(error, failure))
      return false
    } finally {
      setSaving(false)
    }
  }

  return { saving, run }
}
