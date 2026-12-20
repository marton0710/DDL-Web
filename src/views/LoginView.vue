<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NCheckbox, NIcon, NInput, NQrCode, NSpin, useMessage } from 'naive-ui'
import {
  AlarmOutline,
  CalendarOutline,
  EyeOffOutline,
  EyeOutline,
  LayersOutline,
  LockClosedOutline,
  OpenOutline,
  PersonOutline,
  QrCodeOutline,
  RefreshOutline,
  ShieldCheckmarkOutline,
} from '@vicons/ionicons5'
import { authApi } from '../api/auth'
import PrivacyNoticeModal from '../components/PrivacyNoticeModal.vue'
import { getApiErrorMessage } from '../api/client'
import type { QRCodeLoginStatus } from '../api/types'
import { useSession } from '../state/session'
import { useTheme } from '../state/theme'
import ThemeSelect from '../components/ThemeSelect.vue'

type LoginMethod = 'qrcode' | 'password'
type QRCodeState = 'loading' | 'waiting' | 'expired' | 'error'

const QR_POLL_INTERVAL_MS = 1_500
const QR_STATUS_TEXT: Record<QRCodeLoginStatus, string> = {
  '0': '等待使用企业微信扫码…',
  '1': '已确认，正在完成登录…',
  '2': '已扫码，请在手机上确认登录…',
  '3': '二维码已过期，请刷新后重试',
}
const isMobileUserAgent = typeof navigator !== 'undefined'
  && /Android|iPhone|iPad|iPod|IEMobile|Opera Mini|Mobi/i.test(navigator.userAgent)

const router = useRouter()
const message = useMessage()
const { clearSession, setDisplayName } = useSession()
const { isDark } = useTheme()
const loginMethod = ref<LoginMethod>('password')
const account = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const checkingSession = ref(true)
const privacyVisible = ref(false)
const privacyAccepted = ref(false)
const qrCodeUrl = ref('')
const qrCodeState = ref<QRCodeState>('loading')
const qrStatusText = ref('正在获取登录二维码…')
const clearSavedPassword = ref(false)

let qrFlowController: AbortController | null = null

async function checkSession() {
  try {
    const currentUser = await authApi.getCurrentUser()
    setDisplayName(currentUser.name)
    await router.replace('/home')
  } catch {
    clearSession()
    // 登录状态不存在、失效或检查失败时停留在登录页。
  } finally {
    checkingSession.value = false
  }
}

function requirePrivacyAcceptance() {
  if (privacyAccepted.value) return true
  message.warning('请先阅读并确认隐私说明')
  return false
}

async function submitLogin() {
  if (!account.value.trim() || !password.value) {
    message.warning('请输入学号和密码')
    return
  }
  if (!requirePrivacyAcceptance()) return

  submitting.value = true
  try {
    const result = await authApi.login({
      username: account.value.trim(),
      password: password.value,
    })
    setDisplayName(result.name)
    password.value = ''
    await router.replace('/home')
  } catch (error) {
    message.error(getApiErrorMessage(error, '登录失败，请稍后重试'))
  } finally {
    submitting.value = false
  }
}

function cancelQRCodeFlow() {
  qrFlowController?.abort()
  qrFlowController = null
}

function updateQRCodeStatus(status: QRCodeLoginStatus) {
  const expired = status === '3'
  qrCodeState.value = expired ? 'expired' : 'waiting'
  qrStatusText.value = QR_STATUS_TEXT[status]
  return !expired
}

function showQRCodeError(error: unknown, fallback: string) {
  qrCodeState.value = 'error'
  qrStatusText.value = getApiErrorMessage(error, fallback)
}

function waitForNextQRCodeCheck(signal: AbortSignal) {
  return new Promise<boolean>((resolve) => {
    if (signal.aborted) {
      resolve(false)
      return
    }

    const finish = (active: boolean) => {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', handleAbort)
      resolve(active)
    }
    const handleAbort = () => finish(false)
    const timer = window.setTimeout(() => finish(true), QR_POLL_INTERVAL_MS)
    signal.addEventListener('abort', handleAbort, { once: true })
  })
}

async function pollQRCodeLogin(sessionId: string, signal: AbortSignal) {
  while (!signal.aborted) {
    try {
      const result = await authApi.loginWithQRCode({
        qrlogin_session_id: sessionId,
        clear_password: clearSavedPassword.value,
      }, signal)

      if (signal.aborted) return
      if ('detail' in result) {
        if (!updateQRCodeStatus(result.detail)) return
        if (!await waitForNextQRCodeCheck(signal)) return
        continue
      }

      setDisplayName(result.name)
      message.success('扫码登录成功')
      await router.replace('/home')
      return
    } catch (error) {
      if (signal.aborted) return
      showQRCodeError(error, '扫码登录失败，请重新获取二维码')
      return
    }
  }
}

async function loadQRCode() {
  cancelQRCodeFlow()
  const flowController = new AbortController()
  qrFlowController = flowController
  qrCodeUrl.value = ''
  qrCodeState.value = 'loading'
  qrStatusText.value = '正在获取登录二维码…'

  try {
    const result = await authApi.getLoginQRCode(flowController.signal)
    if (flowController.signal.aborted) return

    qrCodeUrl.value = result.qrcode_url
    qrCodeState.value = 'waiting'
    qrStatusText.value = QR_STATUS_TEXT['0']
    await pollQRCodeLogin(result.session_id, flowController.signal)
  } catch (error) {
    if (flowController.signal.aborted) return
    showQRCodeError(error, '二维码获取失败，请稍后重试')
  } finally {
    if (qrFlowController === flowController) qrFlowController = null
  }
}

function selectLoginMethod(method: LoginMethod) {
  if (loginMethod.value === method) return
  if (method === 'qrcode' && !requirePrivacyAcceptance()) return

  if (method === 'password') cancelQRCodeFlow()
  loginMethod.value = method

  if (method === 'qrcode') {
    void loadQRCode()
  }
}

onMounted(checkSession)
onBeforeUnmount(() => cancelQRCodeFlow())
</script>

<template>
  <div class="login-page">
    <header class="login-header">
      <RouterLink to="/login" class="login-brand">
        <img
          :src="isDark ? '/assets/brand/logo-lockup-header.png' : '/assets/brand/logo-lockup.png'"
          alt="聚合截止线"
        />
      </RouterLink>
      <div class="login-header-actions">
        <button type="button" class="header-text-link" @click="privacyVisible = true">隐私说明</button>
        <ThemeSelect />
      </div>
    </header>

    <main class="login-main">
      <section class="login-art" aria-label="聚合截止时间简介与插画">
        <div class="art-copy">
          <span class="hero-badge">CQUPT 作业与截止时间聚合</span>
          <h2>让每一个截止时间，<span>都清晰可见</span></h2>
          <p>一站式汇总学在重邮、学习通与雨课堂作业，配合临期提醒与日历订阅，不再错过任何一次提交。</p>
        </div>

        <div class="art-visual">
          <div class="art-glow" />
          <img src="/assets/illustrations/deadline-calendar.png" alt="日历、绿植与时钟" />
        </div>

        <div class="hero-pills">
          <span><NIcon><LayersOutline /></NIcon>多平台聚合</span>
          <span><NIcon><AlarmOutline /></NIcon>24h 临期提醒</span>
          <span><NIcon><CalendarOutline /></NIcon>ICS 日历同步</span>
        </div>
      </section>

      <section class="login-card">
        <div class="login-card-heading">
          <h1>统一认证登录</h1>
          <p>{{ loginMethod === 'qrcode' ? '请使用企业微信扫码，并在手机上确认登录。' : '使用统一认证码和密码完成登录。' }}</p>
        </div>

        <div class="login-method-tabs" role="tablist" aria-label="登录方式">
          <button
            id="password-login-tab"
            type="button"
            class="method-tab"
            :class="{ active: loginMethod === 'password' }"
            role="tab"
            :aria-selected="loginMethod === 'password'"
            @click="selectLoginMethod('password')"
          >
            <NIcon :size="17"><LockClosedOutline /></NIcon>
            <span>密码登录</span>
          </button>
          <button
            id="qrcode-login-tab"
            type="button"
            class="method-tab"
            :class="{ active: loginMethod === 'qrcode' }"
            role="tab"
            :aria-selected="loginMethod === 'qrcode'"
            :disabled="checkingSession"
            :title="!privacyAccepted ? '请先确认隐私政策' : undefined"
            @click="selectLoginMethod('qrcode')"
          >
            <NIcon :size="17"><QrCodeOutline /></NIcon>
            <span>扫码登录</span>
          </button>
        </div>

        <div
          v-if="loginMethod === 'qrcode'"
          class="qrcode-login"
          role="tabpanel"
          aria-labelledby="qrcode-login-tab"
        >
          <div class="qrcode-password-option">
            <NCheckbox v-model:checked="clearSavedPassword">
              扫码登录后清除已保存的统一认证密码
            </NCheckbox>
            <p>仅清除本平台保存的密码，不会修改统一认证密码；后续登录态失效时需重新登录。</p>
          </div>

          <div class="qrcode-stage">
            <NSpin v-if="qrCodeState === 'loading'" size="large" />
            <NQrCode
              v-else-if="qrCodeUrl"
              :value="qrCodeUrl"
              :size="214"
              :padding="12"
              error-correction-level="H"
              color="#0f172a"
              background-color="#ffffff"
            />
            <NIcon v-else :size="68"><QrCodeOutline /></NIcon>

            <div
              v-if="qrCodeState === 'expired' || qrCodeState === 'error'"
              class="qrcode-retry-overlay"
            >
              <NButton type="primary" size="large" @click="loadQRCode">
                <template #icon><NIcon :size="22"><RefreshOutline /></NIcon></template>
                <span>刷新二维码</span>
              </NButton>
            </div>
          </div>

          <div class="qrcode-status" :class="`is-${qrCodeState}`" aria-live="polite">
            <span class="status-dot" />
            {{ qrStatusText }}
          </div>

          <a
            v-if="qrCodeState === 'waiting' && isMobileUserAgent"
            class="qrcode-device-link"
            :href="qrCodeUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            <NIcon><OpenOutline /></NIcon>
            当前设备打开
          </a>
        </div>

        <form
          v-else
          role="tabpanel"
          aria-labelledby="password-login-tab"
          @submit.prevent="submitLogin"
        >
          <NInput v-model:value="account" size="large" placeholder="统一认证码" aria-label="统一认证码" autocomplete="username">
            <template #prefix><NIcon :size="20"><PersonOutline /></NIcon></template>
          </NInput>
          <NInput
            v-model:value="password"
            size="large"
            :type="showPassword ? 'text' : 'password'"
            placeholder="密码"
            aria-label="密码"
            autocomplete="current-password"
          >
            <template #prefix><NIcon :size="19"><LockClosedOutline /></NIcon></template>
            <template #suffix>
              <NButton text :aria-label="showPassword ? '隐藏密码' : '显示密码'" @click="showPassword = !showPassword">
                <template #icon><NIcon :size="20"><EyeOffOutline v-if="showPassword" /><EyeOutline v-else /></NIcon></template>
              </NButton>
            </template>
          </NInput>
          <div class="privacy-consent">
            <NCheckbox v-model:checked="privacyAccepted">
              我已知晓
            </NCheckbox>
            <NButton text type="primary" @click="privacyVisible = true">《隐私政策》</NButton>
          </div>
          <NButton
            class="login-submit-btn"
            attr-type="submit"
            type="primary"
            size="large"
            block
            :loading="submitting || checkingSession"
            :disabled="submitting || checkingSession || !privacyAccepted"
          >
            登录
          </NButton>
        </form>

        <div class="login-note primary-note">
          <NIcon :size="21"><ShieldCheckmarkOutline /></NIcon>
          <span>本平台仅支持重庆邮电大学，请使用重庆邮电大学统一认证完成本平台登录。</span>
        </div>
        <div class="login-note">
          <NIcon :size="19"><LayersOutline /></NIcon>
          <span>登录后，可在「我的」中按需绑定学习平台获取作业</span>
        </div>
      </section>
    </main>

    <PrivacyNoticeModal v-model:show="privacyVisible" />
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
}

.login-header {
  position: sticky;
  top: 0;
  z-index: 20;
  height: 66px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--header-border);
  padding: 0 28px;
  background: var(--header-bg);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
}

.login-brand img {
  display: block;
  height: 40px;
  width: auto;
}

.login-header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-text-link {
  border: 0;
  padding: 6px 10px;
  border-radius: 8px;
  color: var(--text-secondary);
  background: transparent;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.16s ease, background-color 0.16s ease;
}

.header-text-link:hover {
  color: var(--primary-text);
  background: var(--primary-soft);
}

.login-main {
  width: min(1180px, calc(100% - 64px));
  min-height: calc(100vh - 66px);
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) 446px;
  align-items: center;
  gap: 68px;
  margin: 0 auto;
  padding: 40px 0 56px;
}

.login-art {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 22px;
}

.art-copy {
  max-width: 500px;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  margin-bottom: 14px;
  border: 1px solid var(--primary-border);
  border-radius: 999px;
  color: var(--primary-text);
  background: var(--primary-soft);
  font-size: 12px;
  font-weight: 700;
}

.art-copy h2 {
  margin: 0 0 12px;
  color: var(--text-strong);
  font-size: clamp(28px, 3vw, 38px);
  font-weight: 800;
  line-height: 1.22;
  letter-spacing: -0.9px;
}

.art-copy h2 span {
  background: linear-gradient(135deg, var(--primary), var(--accent-indigo));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.art-copy p {
  margin: 0;
  color: var(--text-secondary);
  font-size: 14.5px;
  line-height: 1.7;
}

.art-visual {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 0;
}

.art-glow {
  position: absolute;
  width: 420px;
  height: 290px;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--primary) 26%, transparent), transparent 70%);
  filter: blur(10px);
}

.art-visual img {
  position: relative;
  z-index: 1;
  width: min(100%, 420px);
  opacity: var(--illustration-opacity);
  filter: var(--illustration-filter) drop-shadow(0 24px 36px rgba(15, 23, 42, 0.14));
  animation: gentle-float 6s ease-in-out infinite;
}

@keyframes gentle-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-7px); }
}

.hero-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.hero-pills span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--text-secondary);
  background: var(--surface-card);
  font-size: 12.5px;
  font-weight: 600;
  box-shadow: var(--shadow-xs);
}

.hero-pills span :deep(.n-icon) {
  color: var(--primary-text);
  font-size: 15px;
}

.login-card {
  width: 100%;
  justify-self: center;
  padding: 36px 34px 30px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: var(--surface-card);
  box-shadow: var(--shadow-raised);
  backdrop-filter: blur(18px);
}

.login-card-heading {
  margin-bottom: 22px;
}

.login-card h1 {
  margin: 0 0 8px;
  color: var(--text-strong);
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.6px;
}

.login-card-heading p {
  margin: 0;
  color: var(--text-secondary);
  font-size: 13.5px;
}

.login-card form {
  display: grid;
  gap: 14px;
}

.login-method-tabs {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  padding: 4px;
  margin-bottom: 22px;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: var(--surface-soft);
}

.method-tab {
  height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border: 0;
  border-radius: 9px;
  color: var(--text-secondary);
  background: transparent;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
}

.method-tab:hover:not(:disabled) {
  color: var(--text-strong);
}

.method-tab.active {
  color: var(--primary-text);
  background: var(--surface-card-solid);
  box-shadow: var(--shadow-xs);
}

.method-tab:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.login-submit-btn {
  height: 44px;
  font-size: 15px;
  box-shadow: 0 8px 20px -5px rgba(37, 99, 235, 0.45);
}

.qrcode-login {
  display: grid;
  justify-items: center;
  gap: 15px;
}

.qrcode-password-option {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface-soft);
}

.qrcode-password-option p {
  margin: 6px 0 0 24px;
  color: var(--text-tertiary);
  font-size: 11.5px;
  line-height: 1.55;
}

.qrcode-stage {
  position: relative;
  width: 244px;
  height: 244px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: 18px;
  color: var(--text-disabled);
  background: var(--surface-subtle);
  box-shadow: inset 0 0 0 6px var(--surface-card-solid);
}

.qrcode-stage :deep(.n-qr-code) {
  /* 二维码的 size 仅包含画布，内边距需额外占用空间。 */
  box-sizing: content-box;
}

.qrcode-retry-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--surface-card) 82%, transparent);
  backdrop-filter: blur(6px);
}

.qrcode-status {
  min-height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 13px;
  text-align: center;
}

.status-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.qrcode-status.is-loading .status-dot,
.qrcode-status.is-waiting .status-dot {
  background: var(--primary);
  box-shadow: 0 0 0 5px var(--focus-ring);
  animation: status-pulse 1.4s ease-in-out infinite;
}

.qrcode-status.is-expired,
.qrcode-status.is-error {
  color: var(--danger-text);
}

.qrcode-status.is-expired .status-dot,
.qrcode-status.is-error .status-dot {
  background: var(--danger-text);
}

.qrcode-device-link {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  color: var(--primary-text);
  font-size: 13px;
  font-weight: 600;
}

.qrcode-device-link:hover {
  text-decoration: underline;
}

@keyframes status-pulse {
  0%, 100% { opacity: 0.62; }
  50% { opacity: 1; }
}

.privacy-consent {
  display: flex;
  align-items: center;
  gap: 2px;
  color: var(--text-secondary);
  font-size: 12.5px;
}

.login-note {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-top: 14px;
  color: var(--text-tertiary);
  font-size: 12px;
  line-height: 1.5;
}

.login-note :deep(.n-icon) {
  flex: 0 0 auto;
}

.login-note.primary-note {
  margin-top: 18px;
  padding: 11px 14px;
  border: 1px solid var(--primary-border);
  border-radius: 12px;
  color: var(--text-secondary);
  background: var(--primary-soft);
}

.login-note.primary-note :deep(.n-icon) {
  color: var(--primary-text);
}

@media (max-width: 960px) {
  .login-header {
    height: 60px;
    padding: 0 20px;
  }

  .login-brand img {
    height: 36px;
  }

  .login-main {
    width: min(100% - 32px, 540px);
    min-height: calc(100vh - 60px);
    grid-template-columns: 1fr;
    padding: 32px 0 48px;
  }

  .login-art {
    display: none;
  }

  .login-card {
    padding: 34px 28px 28px;
  }
}

@media (max-width: 520px) {
  .login-card {
    padding: 28px 20px 24px;
    border-radius: 20px;
  }

  .login-card h1 {
    font-size: 25px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .art-visual img,
  .qrcode-status.is-loading .status-dot,
  .qrcode-status.is-waiting .status-dot {
    animation: none;
  }
}
</style>
