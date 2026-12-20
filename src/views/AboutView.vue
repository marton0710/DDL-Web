<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { NButton, NIcon } from 'naive-ui'
import {
  AlarmOutline,
  ChevronForwardOutline,
  ClipboardOutline,
  InformationCircleOutline,
  RefreshOutline,
  ShieldCheckmarkOutline,
} from '@vicons/ionicons5'
import MainHeader from '../components/MainHeader.vue'
import PrivacyNoticeModal from '../components/PrivacyNoticeModal.vue'
import { systemApi } from '../api/system'

const privacyVisible = ref(false)
const version = ref('加载中…')

onMounted(async () => {
  try {
    version.value = `v${await systemApi.getVersion()}`
  } catch {
    version.value = '暂时无法获取'
  }
})
</script>

<template>
  <div class="about-page">
    <MainHeader />

    <main class="about-main">
      <div class="page-shell">
        <section class="surface-card about-hero">
          <div class="about-hero-copy">
            <span class="about-kicker">ABOUT DDL-WEB</span>
            <h1>关于聚合截止线</h1>
            <h2>让每一个截止时间，都清晰可见</h2>
            <p>聚合截止线用于整合多个学习平台的作业与截止时间，帮助学生集中查看、合理安排进度，不再遗漏任何一次提交。</p>
          </div>
          <div class="about-hero-visual">
            <img src="/assets/illustrations/deadline-calendar.png" alt="日历与截止时间插画" />
          </div>
        </section>

        <section class="feature-section">
          <h2 class="section-title">我们能做什么</h2>
          <div class="feature-grid">
            <article class="surface-card feature-card">
              <span class="feature-icon blue"><NIcon :size="26"><ClipboardOutline /></NIcon></span>
              <div>
                <h3>聚合作业</h3>
                <p>集中展示学在重邮、学习通和雨课堂的作业任务，统一视图告别来回切换。</p>
              </div>
            </article>
            <article class="surface-card feature-card">
              <span class="feature-icon orange"><NIcon :size="26"><AlarmOutline /></NIcon></span>
              <div>
                <h3>截止提醒</h3>
                <p>按剩余时间清晰标记临期与逾期任务，优先聚焦最紧迫的截止事项。</p>
              </div>
            </article>
            <article class="surface-card feature-card">
              <span class="feature-icon teal"><NIcon :size="26"><RefreshOutline /></NIcon></span>
              <div>
                <h3>同步扩展</h3>
                <p>支持 QQ 机器人提醒、Meet 课程表同步，也可通过 ICS 订阅接入常用日历。</p>
              </div>
            </article>
          </div>
        </section>

        <section class="privacy-section">
          <h2 class="section-title">数据与隐私</h2>
          <button type="button" class="surface-card privacy-entry" @click="privacyVisible = true">
            <span class="privacy-entry-icon"><NIcon :size="24"><ShieldCheckmarkOutline /></NIcon></span>
            <span class="privacy-entry-copy">
              <strong>查看隐私政策</strong>
              <small>了解系统处理的信息、使用目的、保存方式和您的控制选项。</small>
            </span>
            <NIcon class="privacy-arrow" :size="20"><ChevronForwardOutline /></NIcon>
          </button>
        </section>

        <section class="surface-card project-card">
          <div class="version">
            <span class="version-icon"><NIcon :size="22"><InformationCircleOutline /></NIcon></span>
            <div>
              <strong>网站版本</strong>
              <span class="version-pill tabular-nums">{{ version }}</span>
            </div>
          </div>
          <div class="project-actions">
            <NButton
              class="feedback-btn"
              tag="a"
              href="https://github.com/marton0710/CQUPTDDL/issues"
              target="_blank"
              rel="noopener noreferrer"
              size="large"
              type="primary"
            >
              <template #icon><NIcon><ShieldCheckmarkOutline /></NIcon></template>
              如有建议，欢迎反馈给我们
            </NButton>
          </div>
        </section>
      </div>
    </main>

    <PrivacyNoticeModal v-model:show="privacyVisible" />
  </div>
</template>

<style scoped>
.about-main {
  min-height: calc(100vh - 66px);
  padding: 34px 0 64px;
}

.about-main .page-shell {
  width: min(1140px, calc(100% - 48px));
  display: grid;
  gap: 28px;
}

.about-hero {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  align-items: center;
  gap: 32px;
  padding: 40px 44px;
  border-radius: 24px;
  background: var(--hero-gradient);
}

.about-kicker {
  display: inline-block;
  margin-bottom: 12px;
  padding: 4px 11px;
  border: 1px solid var(--primary-border);
  border-radius: 999px;
  color: var(--primary-text);
  background: var(--primary-soft);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.7px;
}

.about-hero h1 {
  margin: 0;
  color: var(--text-strong);
  font-size: clamp(32px, 3.6vw, 44px);
  font-weight: 800;
  line-height: 1.16;
  letter-spacing: -1px;
}

.about-hero h2 {
  margin: 12px 0 16px;
  font-size: clamp(20px, 2vw, 26px);
  font-weight: 750;
  background: linear-gradient(135deg, var(--primary), var(--accent-indigo));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.about-hero p {
  margin: 0;
  color: var(--text-secondary);
  font-size: 15px;
  line-height: 1.75;
}

.about-hero-visual {
  display: flex;
  justify-content: center;
}

.about-hero img {
  width: min(100%, 380px);
  max-height: 230px;
  object-fit: contain;
  opacity: var(--illustration-opacity);
  filter: var(--illustration-filter) drop-shadow(0 18px 28px rgba(15, 23, 42, 0.12));
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-top: 14px;
}

.feature-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: 24px;
  border-radius: 20px;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.feature-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-hover);
  border-color: var(--primary-border);
}

.feature-icon {
  width: 50px;
  height: 50px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  color: white;
}

.feature-icon.blue {
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  box-shadow: 0 8px 18px -4px rgba(37, 99, 235, 0.4);
}

.feature-icon.orange {
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  box-shadow: 0 8px 18px -4px rgba(234, 88, 12, 0.4);
}

.feature-icon.teal {
  background: linear-gradient(135deg, #10b981, #0d9488);
  box-shadow: 0 8px 18px -4px rgba(13, 148, 136, 0.4);
}

.feature-card h3 {
  margin: 0 0 6px;
  color: var(--text-strong);
  font-size: 18px;
  font-weight: 750;
}

.feature-card p {
  margin: 0;
  color: var(--text-secondary);
  font-size: 13.5px;
  line-height: 1.7;
}

.privacy-entry {
  width: 100%;
  min-height: 86px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  margin-top: 14px;
  padding: 18px 22px;
  border-radius: 18px;
  color: var(--text-secondary);
  text-align: left;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.privacy-entry:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-hover);
  border-color: var(--primary-border);
}

.privacy-entry-icon {
  width: 46px;
  height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 13px;
  color: var(--primary-text);
  background: var(--primary-soft);
}

.privacy-entry-copy {
  min-width: 0;
  display: grid;
  gap: 4px;
}

.privacy-entry strong {
  color: var(--text-strong);
  font-size: 15.5px;
  font-weight: 700;
}

.privacy-entry small {
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.privacy-arrow {
  color: var(--text-tertiary);
  transition: transform 0.18s ease, color 0.18s ease;
}

.privacy-entry:hover .privacy-arrow {
  color: var(--primary-text);
  transform: translateX(3px);
}

.project-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 26px;
  border-radius: 20px;
}

.version {
  display: flex;
  align-items: center;
  gap: 14px;
}

.version-icon {
  width: 42px;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  color: var(--primary-text);
  background: var(--primary-soft);
}

.version > div {
  display: flex;
  align-items: center;
  gap: 10px;
}

.version strong {
  color: var(--text-strong);
  font-size: 15px;
}

.version-pill {
  padding: 3px 10px;
  border-radius: 999px;
  color: var(--primary-text);
  background: var(--primary-soft);
  font-size: 13px;
  font-weight: 700;
}

.feedback-btn {
  box-shadow: 0 6px 18px -4px rgba(37, 99, 235, 0.4);
}

@media (max-width: 900px) {
  .about-main {
    padding: 24px 0 48px;
  }

  .about-main .page-shell {
    width: min(100% - 28px, 1140px);
    gap: 22px;
  }

  .about-hero {
    grid-template-columns: 1fr;
    padding: 30px 24px;
    text-align: center;
  }

  .about-hero img {
    max-height: 190px;
  }

  .feature-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .about-main .page-shell {
    width: calc(100% - 20px);
  }

  .about-hero h1 {
    font-size: 28px;
  }

  .about-hero h2 {
    font-size: 19px;
  }

  .privacy-entry {
    padding: 16px;
  }

  .privacy-entry small {
    white-space: normal;
    line-height: 1.55;
  }

  .project-card {
    flex-direction: column;
    align-items: stretch;
    padding: 20px;
  }

  .version {
    justify-content: center;
  }

  .project-actions {
    display: flex;
    justify-content: center;
  }
}
</style>
