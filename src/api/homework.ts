import { apiRequest } from './client'
import type { HomeworkResponse } from './types'
import { getPlatformQuery, type PlatformFilter } from '../domain/platform'

export const homeworkApi = {
  getHomeworks(signal?: AbortSignal) {
    return apiRequest<HomeworkResponse>('/api/homework', { signal })
  },

  refresh(platform: PlatformFilter = 'all') {
    return apiRequest<string[]>(`/api/homework/refresh${getPlatformQuery(platform)}`, {
      method: 'POST',
    })
  },

  setCompleted(id: string, isComplete: boolean) {
    return apiRequest<void>(`/api/homework/${encodeURIComponent(id)}/complete`, {
      method: 'POST',
      body: { is_complete: isComplete },
    })
  },
}
