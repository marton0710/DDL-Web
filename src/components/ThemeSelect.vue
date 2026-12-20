<script setup lang="ts">
import { NIcon, NTooltip } from 'naive-ui'
import { DesktopOutline, MoonOutline, SunnyOutline } from '@vicons/ionicons5'
import { useTheme } from '../state/theme'

const { preference, setThemePreference } = useTheme()

const options = [
  { label: '浅色模式', value: 'light' as const, icon: SunnyOutline },
  { label: '跟随系统', value: 'system' as const, icon: DesktopOutline },
  { label: '深色模式', value: 'dark' as const, icon: MoonOutline },
]
</script>

<template>
  <div class="theme-switcher" role="radiogroup" aria-label="主题模式">
    <NTooltip v-for="option in options" :key="option.value" placement="bottom" :delay="350">
      <template #trigger>
        <button
          type="button"
          class="theme-option"
          role="radio"
          :aria-checked="preference === option.value"
          :aria-label="option.label"
          :class="{ active: preference === option.value }"
          @click="setThemePreference(option.value)"
        >
          <NIcon :size="15">
            <component :is="option.icon" />
          </NIcon>
        </button>
      </template>
      {{ option.label }}
    </NTooltip>
  </div>
</template>

<style scoped>
.theme-switcher {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface-soft);
}

.theme-option {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 999px;
  padding: 0;
  color: var(--text-tertiary);
  background: transparent;
  cursor: pointer;
  transition: color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease, transform 0.15s ease;
}

.theme-option:hover {
  color: var(--text-strong);
}

.theme-option.active {
  color: var(--primary-text);
  background: var(--surface-card-solid);
  box-shadow: var(--shadow-xs);
}

.theme-option:active {
  transform: scale(0.94);
}
</style>
