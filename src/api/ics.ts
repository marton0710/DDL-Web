import { apiRequest, getApiUrl } from './client'
import type { IcsSubscription, IcsSubscriptionCreated } from './types'
import { getPlatformQuery, type PlatformFilter } from '../domain/platform'

export const icsApi = {
  list(signal?: AbortSignal) {
    return apiRequest<IcsSubscription[]>('/api/ics/subscription', { signal })
  },

  create() {
    return apiRequest<IcsSubscriptionCreated>('/api/ics/subscription', { method: 'POST' })
  },

  revoke(id: string) {
    return apiRequest<void>(`/api/ics/subscription/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}

export function getIcsFeedUrl(token: string, platform: PlatformFilter = 'all'): string {
  const path = `/api/ics/feed/${encodeURIComponent(token)}.ics${getPlatformQuery(platform)}`
  return new URL(getApiUrl(path), window.location.origin).href
}
