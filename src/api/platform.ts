import { apiRequest } from './client'
import type { LoginInput, PlatformName } from './types'

const idsBindUrls = {
  学在重邮: '/api/platform/xzcy/bind',
  雨课堂: '/api/platform/yuketang/bind',
}

function platformUrl(platform: PlatformName, action: 'unbind' | 'valid_cookie'): string {
  return `/api/platform/${encodeURIComponent(platform)}/${action}`
}

export const platformApi = {
  bindWithIds(platform: keyof typeof idsBindUrls) {
    return apiRequest<void>(idsBindUrls[platform], { method: 'POST' })
  },

  bindChaoxing({ username, password }: LoginInput) {
    return apiRequest<void>('/api/platform/chaoxing/bind', {
      method: 'POST',
      body: { username, password },
    })
  },

  unbind(platform: PlatformName) {
    return apiRequest<void>(platformUrl(platform, 'unbind'), {
      method: 'POST',
    })
  },

  getCookieValidity(platform: PlatformName) {
    return apiRequest<boolean | null>(platformUrl(platform, 'valid_cookie'))
  },
}
