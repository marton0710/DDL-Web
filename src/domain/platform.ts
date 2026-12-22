import type { PlatformName } from '../api/types'

export interface PlatformMeta {
  name: PlatformName
  mark: '邮' | '学' | '雨'
}

export const PLATFORM_META: readonly PlatformMeta[] = [
  { name: '学在重邮', mark: '邮' },
  { name: '学习通', mark: '学' },
  { name: '雨课堂', mark: '雨' },
]

export type PlatformFilter = 'all' | PlatformName

export const PLATFORM_OPTIONS = [
  { label: '全部平台', value: 'all' },
  ...PLATFORM_META.map(({ name }) => ({ label: name, value: name })),
]

export function getPlatformQuery(platform: PlatformFilter): string {
  return platform === 'all' ? '' : `?platform=${encodeURIComponent(platform)}`
}
