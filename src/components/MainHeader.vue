<script setup lang="ts">
import { NIcon } from 'naive-ui'
import {
  ClipboardOutline,
  InformationCircleOutline,
  PersonOutline,
} from '@vicons/ionicons5'
import { useSession } from '../state/session'
import { useTheme } from '../state/theme'
import ThemeSelect from './ThemeSelect.vue'

const { avatarText, displayName } = useSession()
const { isDark } = useTheme()
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <RouterLink class="brand" to="/home" aria-label="聚合截止线首页">
        <img
          :src="isDark ? '/assets/brand/logo-lockup-header.png' : '/assets/brand/logo-lockup.png'"
          alt="聚合截止线"
        />
      </RouterLink>

      <nav class="desktop-nav" aria-label="主导航">
        <RouterLink to="/home">
          <NIcon :size="16"><ClipboardOutline /></NIcon>
          <span>作业</span>
        </RouterLink>
        <RouterLink to="/profile">
          <NIcon :size="16"><PersonOutline /></NIcon>
          <span>我的</span>
        </RouterLink>
        <RouterLink to="/about">
          <NIcon :size="16"><InformationCircleOutline /></NIcon>
          <span>关于</span>
        </RouterLink>
      </nav>

      <div class="header-actions">
        <ThemeSelect />
        <RouterLink
          to="/profile"
          class="profile-entry"
          :aria-label="displayName ? `当前用户：${displayName}` : '当前用户'"
        >
          <span class="profile-name">{{ displayName || '个人中心' }}</span>
          <span class="avatar">{{ avatarText }}</span>
        </RouterLink>
      </div>
    </div>
  </header>

  <nav class="mobile-bottom-nav" aria-label="移动端主导航">
    <RouterLink to="/home"><NIcon><ClipboardOutline /></NIcon><span>作业</span></RouterLink>
    <RouterLink to="/profile"><NIcon><PersonOutline /></NIcon><span>我的</span></RouterLink>
    <RouterLink to="/about"><NIcon><InformationCircleOutline /></NIcon><span>关于</span></RouterLink>
  </nav>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 30;
  height: 66px;
  border-bottom: 1px solid var(--header-border);
  background: var(--header-bg);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
}

.header-inner {
  position: relative;
  width: min(1360px, calc(100% - 48px));
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 auto;
}

.brand {
  display: inline-flex;
  align-items: center;
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.brand:hover {
  opacity: 0.88;
}

.brand img {
  width: 152px;
  height: 40px;
  display: block;
  object-fit: contain;
}

.desktop-nav {
  position: absolute;
  left: 50%;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface-soft);
  transform: translateX(-50%);
}

.desktop-nav a {
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 16px;
  border-radius: 999px;
  color: var(--text-secondary);
  font-size: 13.5px;
  font-weight: 600;
  transition: color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;
}

.desktop-nav a:hover {
  color: var(--text-strong);
  background: var(--surface-hover);
}

.desktop-nav a.router-link-active {
  color: var(--primary-text);
  background: var(--surface-card-solid);
  box-shadow: var(--shadow-xs);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.profile-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid transparent;
  border-radius: 999px;
  padding: 4px 5px 4px 13px;
  transition: background-color 0.18s ease, border-color 0.18s ease;
}

.profile-entry:hover {
  border-color: var(--line);
  background: var(--surface-soft);
}

.profile-name {
  max-width: 112px;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avatar {
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  color: white;
  background: linear-gradient(135deg, #3b82f6, #4f46e5);
  font-size: 13.5px;
  font-weight: 700;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.28);
}

.mobile-bottom-nav {
  display: none;
}

@media (max-width: 720px) {
  .site-header {
    height: 58px;
  }

  .header-inner {
    width: calc(100% - 24px);
  }

  .brand img {
    width: 134px;
    height: 35px;
  }

  .desktop-nav,
  .profile-entry {
    display: none;
  }

  .mobile-bottom-nav {
    position: fixed;
    inset: auto 0 0;
    z-index: 40;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    border-top: 1px solid var(--header-border);
    padding: 6px max(12px, env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
    background: var(--header-bg);
    backdrop-filter: blur(20px) saturate(160%);
    -webkit-backdrop-filter: blur(20px) saturate(160%);
  }

  .mobile-bottom-nav a {
    min-height: 50px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    border-radius: 14px;
    color: var(--text-tertiary);
    font-size: 11px;
    font-weight: 600;
    transition: color 0.18s ease, background-color 0.18s ease;
  }

  .mobile-bottom-nav :deep(.n-icon) {
    font-size: 21px;
  }

  .mobile-bottom-nav a.router-link-active {
    color: var(--primary-text);
    background: var(--primary-soft);
  }

  .mobile-bottom-nav a:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: -2px;
  }
}
</style>
