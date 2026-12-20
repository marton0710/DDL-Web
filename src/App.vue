<script setup lang="ts">
import { computed } from 'vue'
import {
  NConfigProvider,
  NMessageProvider,
  darkTheme,
  dateZhCN,
  zhCN,
} from 'naive-ui'
import type { GlobalThemeOverrides } from 'naive-ui'
import { useTheme } from './state/theme'

const { isDark } = useTheme()

const sharedThemeOverrides: GlobalThemeOverrides = {
  common: {
    borderRadius: '10px',
    borderRadiusSmall: '8px',
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif',
    fontWeightStrong: '600',
  },
  Button: {
    borderRadiusSmall: '9px',
    borderRadiusMedium: '10px',
    borderRadiusLarge: '12px',
    fontWeight: '600',
  },
  Input: {
    borderRadius: '11px',
  },
  Select: {
    peers: {
      InternalSelection: {
        borderRadius: '11px',
      },
      InternalSelectMenu: {
        borderRadius: '12px',
      },
    },
  },
  Card: {
    borderRadius: '20px',
    titleFontWeight: '700',
  },
  Modal: {
    borderRadius: '20px',
  },
  Pagination: {
    itemBorderRadius: '8px',
  },
}

const lightThemeOverrides: GlobalThemeOverrides = {
  ...sharedThemeOverrides,
  common: {
    ...sharedThemeOverrides.common,
    primaryColor: '#2563eb',
    primaryColorHover: '#1d4ed8',
    primaryColorPressed: '#1e40af',
    primaryColorSuppl: '#3b82f6',
    infoColor: '#2563eb',
    successColor: '#059669',
    warningColor: '#d97706',
    errorColor: '#dc2626',
    borderColor: 'rgba(15, 23, 42, 0.12)',
    cardColor: '#ffffff',
    modalColor: '#ffffff',
    popoverColor: '#ffffff',
  },
}

const darkThemeOverrides: GlobalThemeOverrides = {
  ...sharedThemeOverrides,
  common: {
    ...sharedThemeOverrides.common,
    primaryColor: '#3b82f6',
    primaryColorHover: '#60a5fa',
    primaryColorPressed: '#2563eb',
    primaryColorSuppl: '#60a5fa',
    infoColor: '#60a5fa',
    successColor: '#34d399',
    warningColor: '#fbbf24',
    errorColor: '#fb7185',
    bodyColor: '#090d16',
    cardColor: '#111827',
    modalColor: '#141c2c',
    popoverColor: '#172033',
    tableColor: '#111827',
    inputColor: '#141c2c',
    actionColor: '#141c2c',
    textColorBase: '#f1f5f9',
    textColor1: '#f8fafc',
    textColor2: '#94a3b8',
    textColor3: '#64748b',
    textColorDisabled: '#475569',
    placeholderColor: '#64748b',
    placeholderColorDisabled: '#475569',
    borderColor: 'rgba(148, 163, 184, 0.2)',
    dividerColor: 'rgba(148, 163, 184, 0.1)',
    hoverColor: '#1c273b',
    tableHeaderColor: '#0d1320',
    tableColorHover: '#161f30',
  },
}

const activeTheme = computed(() => (isDark.value ? darkTheme : null))
const activeThemeOverrides = computed(() => (
  isDark.value ? darkThemeOverrides : lightThemeOverrides
))
</script>

<template>
  <NConfigProvider
    :locale="zhCN"
    :date-locale="dateZhCN"
    :theme="activeTheme"
    :theme-overrides="activeThemeOverrides"
  >
    <NMessageProvider>
      <RouterView />
    </NMessageProvider>
  </NConfigProvider>
</template>
