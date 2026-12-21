<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  NAlert,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NP,
  NPopconfirm,
  NRadioGroup,
  NRadioButton,
  NSpin,
  NTimePicker,
  useMessage,
} from 'naive-ui'
import {
  CalendarOutline,
  ChatbubbleEllipsesOutline,
  ChevronForwardOutline,
  HelpCircleOutline,
  InformationCircleOutline,
  KeyOutline,
  LayersOutline,
  QrCodeOutline,
} from '@vicons/ionicons5'
import AccountActions from '../components/AccountActions.vue'
import CopyButton from '../components/CopyButton.vue'
import MainHeader from '../components/MainHeader.vue'
import IcsSubscriptionModal from '../components/IcsSubscriptionModal.vue'
import InlineConfirmButton from '../components/InlineConfirmButton.vue'
import { authApi } from '../api/auth'
import { getApiErrorMessage } from '../api/client'
import { meetScheduleApi } from '../api/meetschedule'
import { platformApi } from '../api/platform'
import { qqPushApi } from '../api/qqpush'
import type { CurrentUser, QqPushStrategy } from '../api/types'
import { PLATFORM_META, type PlatformMeta } from '../domain/platform'
import { useSession } from '../state/session'
import { useAuthenticationError } from '../composables/useAuthenticationError'
import { copyText } from '../utils/clipboard'

const message = useMessage()
const { avatarText, displayName, setDisplayName } = useSession()
const handleUnauthorized = useAuthenticationError()
const bindDialogOpen = ref(false)
const bindLoading = ref(false)
const qqReminderDialogOpen = ref(false)
const qqBindingGuideOpen = ref(false)
const qqBotNumberInput = ref<HTMLInputElement | null>(null)
const meetScheduleDialogOpen = ref(false)
const meetScheduleGuideOpen = ref(false)
const meetScheduleGroupInput = ref<HTMLInputElement | null>(null)
const qqReminderSaving = ref(false)
const meetScheduleSaving = ref(false)
const icsDialogOpen = ref(false)

const userInfoStatus = ref<'loading' | 'ready' | 'error'>('loading')
const userInfo = ref<CurrentUser>({
  name: '',
  ics_url_count: 0,
  qqpush_config: {
    qqchan_id: null,
    qq_push_strategy: 'scheduled',
    qq_push_at: '07:00:00',
    qq_push_scope: 24,
  },
  is_bound_meetschedule: false,
})

const QQ_BOT_NUMBER = '3483498155'
const MEET_SCHEDULE_GROUP = '1051832310'
const QQ_BOT_JOIN_URL = 'https://qm.qq.com/q/V1z9XRqlau'
const canOpenQqBotDirectly = window.matchMedia('(hover: none) and (pointer: coarse)').matches
const DEFAULT_REMINDER_TIME = '07:00'

function formatReminderTime(value: string): string {
  const match = /^(?:[01]\d|2[0-3]):[0-5]\d/.exec(value)
  return match?.[0] ?? DEFAULT_REMINDER_TIME
}

function reminderTimeToApi(value: string): string {
  return `${formatReminderTime(value)}:00`
}

function updateReminderTime(value: string | null) {
  if (value) qqReminderForm.scheduledPushTime = value
}

const qqReminderForm = reactive({
  qqchanId: '',
  mode: 'scheduled' as QqPushStrategy,
  scheduledPushTime: DEFAULT_REMINDER_TIME,
  coverageHours: 24 as number | null,
})
const meetScheduleKey = ref('')

type PlatformStatus = 'loading' | 'bound' | 'invalid' | 'unbound' | 'error'
interface PlatformState extends PlatformMeta {
  status: PlatformStatus
  unbinding: boolean
}

const platforms = reactive<PlatformState[]>(
  PLATFORM_META.map((platform) => ({ ...platform, status: 'loading', unbinding: false })),
)
const selectedPlatform = ref<PlatformState | null>(null)
const chaoxingCredentials = reactive({ username: '', password: '' })

const profileName = computed(() => userInfo.value.name || displayName.value || '同学')
const connectedPlatformCount = computed(() => platforms.filter((item) => item.status === 'bound').length)
const unboundPlatforms = computed(() => platforms.filter((item) => item.status === 'unbound').map((item) => item.name))
const meetScheduleBound = computed(() => userInfo.value.is_bound_meetschedule)
const connectedServiceCount = computed(() => (
  Number(Boolean(userInfo.value.qqpush_config.qqchan_id))
  + Number(meetScheduleBound.value)
  + Number(userInfo.value.ics_url_count > 0)
))

function describeQqReminder(mode: QqPushStrategy, time: string, hours: number) {
  return mode === 'scheduled'
    ? `每天 ${formatReminderTime(time)}（服务器时间）汇总未来 ${hours} 小时内截止的未完成作业`
    : `每项作业截止前 ${hours} 小时提醒`
}

const qqReminderTimeSummary = computed(() => {
  const config = userInfo.value.qqpush_config
  if (!config.qqchan_id) return ''
  return describeQqReminder(config.qq_push_strategy, config.qq_push_at, config.qq_push_scope)
})
const validReminderScope = computed(() => (
  Number.isInteger(qqReminderForm.coverageHours) && Number(qqReminderForm.coverageHours) > 0
))
const qqReminderDescription = computed(() => (
  validReminderScope.value
    ? describeQqReminder(qqReminderForm.mode, qqReminderForm.scheduledPushTime, Number(qqReminderForm.coverageHours))
    : '请输入至少 1 小时的整数'
))
const canSaveQqReminder = computed(() => (
  validReminderScope.value && Boolean(userInfo.value.qqpush_config.qqchan_id || qqReminderForm.qqchanId.trim())
))
const canSaveMeetSchedule = computed(() => (
  !meetScheduleSaving.value && !meetScheduleBound.value && Boolean(meetScheduleKey.value.trim())
))

async function handleIcsError(error: unknown, fallback: string) {
  if (!await handleUnauthorized(error)) {
    message.error(`${fallback}：${getApiErrorMessage(error, '请稍后重试')}`)
  }
}

async function loadUserInfo() {
  userInfoStatus.value = 'loading'
  try {
    userInfo.value = await authApi.getCurrentUser()
    setDisplayName(userInfo.value.name)
    userInfoStatus.value = 'ready'
  } catch (error) {
    if (await handleUnauthorized(error)) return 'unauthorized'
    userInfoStatus.value = 'error'
    message.error(getApiErrorMessage(error, '账号信息加载失败'))
  }
}

async function loadPlatformStatus(platform: PlatformState) {
  platform.status = 'loading'
  try {
    const validity = await platformApi.getCookieValidity(platform.name)
    platform.status = validity === null ? 'unbound' : validity ? 'bound' : 'invalid'
  } catch (error) {
    if (await handleUnauthorized(error)) return
    platform.status = 'error'
  }
}

function resetQqReminderDraft() {
  const config = userInfo.value.qqpush_config
  qqReminderForm.qqchanId = ''
  qqReminderForm.mode = config.qq_push_strategy
  qqReminderForm.scheduledPushTime = formatReminderTime(config.qq_push_at)
  qqReminderForm.coverageHours = config.qq_push_scope
}

function openQqReminderSettings() {
  resetQqReminderDraft()
  qqReminderDialogOpen.value = true
}

function selectNumber(input: HTMLInputElement | null) {
  if (!input) return
  input.focus({ preventScroll: true })
  input.select()
  input.setSelectionRange(0, input.value.length)
}

async function copyNumber(input: HTMLInputElement | null) {
  if (input && await copyText(input.value)) message.success('已复制')
  else {
    selectNumber(input)
    message.warning('复制失败，请手动选择进行复制')
  }
}

async function saveQqReminderSettings(action: 'save' | 'unbind') {
  const unbind = action === 'unbind'
  if (qqReminderSaving.value || (!unbind && !canSaveQqReminder.value)) return
  const config = unbind
    ? { ...userInfo.value.qqpush_config, qqchan_id: null }
    : {
        qqchan_id: qqReminderForm.qqchanId.trim() || userInfo.value.qqpush_config.qqchan_id,
        qq_push_strategy: qqReminderForm.mode,
        qq_push_at: reminderTimeToApi(qqReminderForm.scheduledPushTime),
        qq_push_scope: Number(qqReminderForm.coverageHours),
      }
  qqReminderSaving.value = true
  try {
    await qqPushApi.configure(config)
    userInfo.value.qqpush_config = config
    qqReminderForm.qqchanId = ''
    qqReminderDialogOpen.value = false
    message.success(unbind ? '已取消 QQ机器人提醒绑定' : 'QQ机器人提醒设置已保存')
  } catch (error) {
    if (await handleUnauthorized(error)) return
    message.error(getApiErrorMessage(error, unbind ? '取消 QQ机器人提醒绑定失败' : 'QQ机器人提醒保存失败'))
  } finally {
    qqReminderSaving.value = false
  }
}

function openMeetScheduleSettings() {
  meetScheduleKey.value = ''
  meetScheduleDialogOpen.value = true
}

async function saveMeetScheduleSettings() {
  if (!canSaveMeetSchedule.value) return
  meetScheduleSaving.value = true
  try {
    await meetScheduleApi.bind({ meetschedule_key: meetScheduleKey.value.trim() })
    userInfo.value.is_bound_meetschedule = true
    meetScheduleKey.value = ''
    meetScheduleDialogOpen.value = false
    message.success('Meet 课程表绑定完成')
  } catch (error) {
    if (await handleUnauthorized(error)) return
    message.error(getApiErrorMessage(error, 'Meet 课程表保存失败'))
  } finally {
    meetScheduleSaving.value = false
  }
}

async function unbindMeetSchedule() {
  meetScheduleSaving.value = true
  try {
    await meetScheduleApi.unbind()
    userInfo.value.is_bound_meetschedule = false
    message.success('Meet 课程表解绑请求已提交')
  } catch (error) {
    if (await handleUnauthorized(error)) return
    message.error(getApiErrorMessage(error, '取消 Meet 课程表绑定失败'))
  } finally {
    meetScheduleSaving.value = false
  }
}

function openPlatformBinding(platform: PlatformState) {
  selectedPlatform.value = platform
  bindDialogOpen.value = true
}

function clearChaoxingCredentials() {
  chaoxingCredentials.username = ''
  chaoxingCredentials.password = ''
}

async function submitPlatformBinding() {
  const platform = selectedPlatform.value
  if (!platform || bindLoading.value) return false

  bindLoading.value = true
  try {
    if (platform.name === '学习通') {
      const username = chaoxingCredentials.username.trim()
      const { password } = chaoxingCredentials
      if (!username || !password) {
        message.warning('请输入学习通账号和密码')
        return false
      }
      await platformApi.bindChaoxing({ username, password })
    } else {
      await platformApi.bindWithIds(platform.name)
    }
    platform.status = 'bound'
    message.success(`${platform.name}绑定完成`)
    return true
  } catch (error) {
    if (!await handleUnauthorized(error)) message.error(getApiErrorMessage(error, '平台绑定失败'))
    return false
  } finally {
    bindLoading.value = false
  }
}

async function unbindPlatform(platform: PlatformState) {
  platform.unbinding = true
  try {
    await platformApi.unbind(platform.name)
    platform.status = 'unbound'
    message.success(`已解绑${platform.name}`)
  } catch (error) {
    if (await handleUnauthorized(error)) return
    message.error(getApiErrorMessage(error, '平台解绑失败'))
  } finally {
    platform.unbinding = false
  }
}

function platformStatusText(status: PlatformStatus): string {
  return {
    loading: '正在检查',
    bound: '连接正常',
    invalid: '连接异常',
    unbound: '尚未绑定',
    error: '状态检查失败',
  }[status]
}

onMounted(async () => {
  if (await loadUserInfo() === 'unauthorized') return
  await Promise.all(platforms.map(loadPlatformStatus))
})
</script>

<template>
  <div class="profile-page">
    <MainHeader />

    <main class="page-shell profile-main">
      <header class="page-heading">
        <span>账号与连接</span>
        <h1>我的</h1>
        <p>管理学习平台、提醒与课程表同步。</p>
      </header>

      <div class="profile-grid">
        <div class="profile-sidebar">
          <aside class="identity-card">
            <div class="identity-banner" aria-hidden="true" />
            <div class="profile-avatar">{{ avatarText }}</div>
            <h2>{{ profileName }}</h2>
            <p class="identity-subtitle">重庆邮电大学统一认证</p>
            <div class="identity-stats">
              <div><strong class="tabular-nums">{{ connectedPlatformCount }}</strong><span>已连接平台</span></div>
              <div><strong class="tabular-nums">{{ userInfoStatus === 'ready' ? connectedServiceCount : '—' }}</strong><span>可选功能</span></div>
            </div>
          </aside>
          <section class="profile-account-actions" aria-label="账号操作">
            <AccountActions :username="userInfo.name" />
          </section>
        </div>

        <div class="profile-content">
          <section class="profile-card platform-card">
            <header>
              <div><span>数据来源</span><h2>学习平台</h2><p>在首页筛选一个平台后，点击刷新即可只更新该平台的作业。</p></div>
              <strong>{{ connectedPlatformCount }}/{{ platforms.length }} 已连接</strong>
            </header>

            <div class="platform-list">
              <article v-for="platform in platforms" :key="platform.name">
                <span class="platform-logo" :class="platform.className">{{ platform.mark }}</span>
                <div class="platform-copy">
                  <strong>{{ platform.name }}</strong>
                  <span
                    class="status-text"
                    :class="{
                      connected: platform.status === 'bound',
                      warning: platform.status === 'invalid' || platform.status === 'error',
                    }"
                  >
                    <i />{{ platformStatusText(platform.status) }}
                  </span>
                </div>
                <div class="platform-actions">
                  <NButton
                    v-if="platform.status === 'error'"
                    size="small"
                    @click="loadPlatformStatus(platform)"
                  >重新检查</NButton>
                  <NButton
                    v-else-if="platform.status !== 'bound'"
                    size="small"
                    type="primary"
                    ghost
                    :disabled="platform.status === 'loading' || platform.unbinding"
                    @click="openPlatformBinding(platform)"
                  >{{ platform.status === 'invalid' ? '重新绑定' : '绑定' }}</NButton>
                  <NPopconfirm
                    v-if="platform.status === 'bound' || platform.status === 'invalid'"
                    positive-text="确认解绑"
                    negative-text="取消"
                    :positive-button-props="{ type: 'error', loading: platform.unbinding }"
                    :negative-button-props="{ disabled: platform.unbinding }"
                    @positive-click="unbindPlatform(platform)"
                  >
                    <template #trigger>
                      <NButton
                        size="small"
                        tertiary
                        type="error"
                        :loading="platform.unbinding"
                        :aria-label="`解绑${platform.name}`"
                      >解绑</NButton>
                    </template>
                    清除{{ platform.name }}凭据和已同步作业？
                  </NPopconfirm>
                </div>
              </article>
            </div>
          </section>

          <section class="profile-card services-card">
            <header><div><span>偏好设置</span><h2>提醒与同步</h2><p>管理 QQ机器人提醒、Meet 课程表与 ICS 日历订阅。</p></div></header>
            <NSpin v-if="userInfoStatus === 'loading'" size="small" />
            <NAlert v-else-if="userInfoStatus === 'error'" type="warning">
              暂时无法获取提醒与同步设置。
              <NButton text type="primary" @click="loadUserInfo">重新加载</NButton>
            </NAlert>
            <NGrid v-else class="service-grid" cols="1 700:3" :x-gap="10" :y-gap="10">
              <NGridItem>
                <div class="service-item">
                  <span class="service-icon key"><NIcon><KeyOutline /></NIcon></span>
                  <div>
                    <strong>QQ机器人提醒</strong>
                    <span>{{ userInfo.qqpush_config.qqchan_id ? '已绑定 · ••••••' : '未配置' }}</span>
                    <small v-if="qqReminderTimeSummary">{{ qqReminderTimeSummary }}</small>
                  </div>
                  <NButton size="small" @click="openQqReminderSettings">设置</NButton>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="service-item">
                  <span class="service-icon layers"><NIcon><LayersOutline /></NIcon></span>
                  <div><strong>Meet 课程表</strong><span>{{ meetScheduleBound ? '已接入' : '未接入' }}</span></div>
                  <InlineConfirmButton v-if="meetScheduleBound" label="解绑" confirm-label="确认解绑" subject="Meet 课程表" size="small" type="error" secondary :loading="meetScheduleSaving" @confirm="unbindMeetSchedule" />
                  <NButton v-else size="small" @click="openMeetScheduleSettings">设置</NButton>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="service-item">
                  <span class="service-icon calendar"><NIcon><CalendarOutline /></NIcon></span>
                  <div><strong>ICS 日历订阅</strong><span>{{ userInfo.ics_url_count }} 个订阅</span></div>
                  <NButton size="small" @click="icsDialogOpen = true">设置</NButton>
                </div>
              </NGridItem>
            </NGrid>
          </section>

          <section class="privacy-strip">
            <NIcon><InformationCircleOutline /></NIcon>
            <div><strong>关于平台凭据</strong><span>平台凭据仅用于完成平台登录及 Cookie 失效后的重新认证。解绑平台会同时移除该平台的作业数据和平台凭据。</span></div>
          </section>
        </div>
      </div>
    </main>

    <IcsSubscriptionModal
      v-model:show="icsDialogOpen"
      v-model:count="userInfo.ics_url_count"
      :unbound-platforms="unboundPlatforms"
      @error="handleIcsError"
    />

    <NModal
      v-model:show="qqReminderDialogOpen"
      :mask-closable="false"
      :close-on-esc="!qqReminderSaving"
      @after-leave="resetQqReminderDraft"
    >
      <NCard class="profile-dialog qq-reminder-dialog" title="QQ机器人提醒" :bordered="false" role="dialog" aria-modal="true">
        <p class="dialog-description">选择提醒方式和临期范围。每次保存时，QQ 机器人都会发送绑定确认消息。</p>
        <NForm label-placement="top" :disabled="qqReminderSaving">
          <NFormItem label="QQ机器人绑定码">
            <div class="qq-binding-control">
              <NInput
                v-model:value="qqReminderForm.qqchanId"
                type="password"
                show-password-on="click"
                :placeholder="userInfo.qqpush_config.qqchan_id ? '已绑定；输入新值可更换' : '请输入绑定码'"
              />
              <div class="binding-guide-entry">
                <span><NIcon><HelpCircleOutline /></NIcon>还没有绑定码？</span>
                <NButton text type="primary" :disabled="qqReminderSaving" @click="qqBindingGuideOpen = true">
                  查看绑定教程 <NIcon><ChevronForwardOutline /></NIcon>
                </NButton>
              </div>
            </div>
          </NFormItem>
          <div class="reminder-mode-field">
            <span class="reminder-field-label">提醒方式</span>
            <NRadioGroup v-model:value="qqReminderForm.mode" :disabled="qqReminderSaving" name="reminder-mode" aria-label="提醒方式">
              <NRadioButton value="scheduled">定时提醒</NRadioButton>
              <NRadioButton value="realtime">实时提醒</NRadioButton>
            </NRadioGroup>
            <p class="reminder-mode-description">{{ qqReminderDescription }}</p>
          </div>
          <div
            class="reminder-setting-grid"
            :class="{ 'single-field': qqReminderForm.mode === 'realtime' }"
          >
            <NFormItem v-if="qqReminderForm.mode === 'scheduled'" label="推送时刻">
              <NTimePicker
                :formatted-value="qqReminderForm.scheduledPushTime"
                class="setting-control"
                format="HH:mm"
                value-format="HH:mm"
                input-readonly
                :actions="['confirm']"
                :clearable="false"
                placeholder="选择推送时间"
                @update:formatted-value="updateReminderTime"
              />
            </NFormItem>
            <NFormItem label="临期范围">
              <NInputNumber
                v-model:value="qqReminderForm.coverageHours"
                class="setting-control"
                :min="1"
                :precision="0"
                :step="1"
                placeholder="至少 1"
              >
                <template #suffix>小时</template>
              </NInputNumber>
            </NFormItem>
          </div>
        </NForm>
        <div class="dialog-actions" :class="{ 'has-unbind': userInfo.qqpush_config.qqchan_id }">
          <InlineConfirmButton v-if="userInfo.qqpush_config.qqchan_id" label="解绑" confirm-label="确认解绑" subject="QQ机器人提醒" type="error" secondary :loading="qqReminderSaving" @confirm="saveQqReminderSettings('unbind')" />
          <div class="dialog-primary-actions">
            <NButton :disabled="qqReminderSaving" @click="qqReminderDialogOpen = false">取消</NButton>
            <NButton type="primary" :loading="qqReminderSaving" :disabled="qqReminderSaving || !canSaveQqReminder" @click="saveQqReminderSettings('save')">保存</NButton>
          </div>
        </div>
      </NCard>
    </NModal>

    <NModal v-model:show="qqBindingGuideOpen" :mask-closable="false">
      <NCard
        class="profile-dialog qq-binding-guide-dialog"
        title="QQ机器人绑定教程"
        :bordered="false"
        role="dialog"
        aria-modal="true"
      >
        <p class="binding-guide-intro">完成下面三步即可获取并填写绑定码</p>

        <ol class="binding-guide-steps">
          <li>
            <header class="binding-guide-step-heading">
              <b>1</b>
              <div><strong>添加 QQ 机器人</strong><span>任选二维码或 QQ 号其中一种方式</span></div>
            </header>
            <div class="bot-add-methods">
              <article class="bot-add-method qr-method">
                <header><NIcon><QrCodeOutline /></NIcon><strong>扫描二维码</strong></header>
                <a
                  class="bot-qr-link"
                  :class="{ interactive: canOpenQqBotDirectly }"
                  :href="canOpenQqBotDirectly ? QQ_BOT_JOIN_URL : undefined"
                  :target="canOpenQqBotDirectly ? '_blank' : undefined"
                  :rel="canOpenQqBotDirectly ? 'noopener noreferrer' : undefined"
                  :aria-label="canOpenQqBotDirectly ? '打开 QQ 添加好友' : undefined"
                >
                  <img src="/assets/qqbot-3483498155.png" alt="x_shine QQ 好友二维码" />
                </a>
                <small>{{ canOpenQqBotDirectly ? '使用手机 QQ 扫一扫，或点击二维码直接添加好友' : '请使用手机 QQ 扫一扫并添加' }}</small>
              </article>
              <article class="bot-add-method number-method">
                <header><NIcon><ChatbubbleEllipsesOutline /></NIcon><strong>搜索 QQ 号</strong></header>
                <div class="bot-number-copy">
                  <input
                    ref="qqBotNumberInput"
                    :value="QQ_BOT_NUMBER"
                    aria-label="机器人 QQ 号"
                    readonly
                    @click="selectNumber(qqBotNumberInput)"
                  />
                  <CopyButton label="复制机器人 QQ 号" @click="copyNumber(qqBotNumberInput)" />
                </div>
                <small>在 QQ 中搜索账号并添加好友</small>
              </article>
            </div>
          </li>
          <li>
            <header class="binding-guide-step-heading">
              <b>2</b>
              <div><strong>获取绑定码</strong><span>向新账号发送注册指令</span></div>
            </header>
            <div class="bot-help-command">
              <span>添加好友后，向该账号发送 <code>/register</code> 获取绑定码。</span>
            </div>
          </li>
          <li>
            <header class="binding-guide-step-heading">
              <b>3</b>
              <div><strong>填写绑定码</strong><span>返回设置窗口完成绑定</span></div>
            </header>
            <p class="binding-guide-step-copy">获取绑定码后，返回上一层窗口，将它粘贴到“QQ机器人绑定码”输入框并保存。</p>
          </li>
        </ol>

        <div class="dialog-actions">
          <NButton type="primary" @click="qqBindingGuideOpen = false">我知道了</NButton>
        </div>
      </NCard>
    </NModal>

    <NModal
      v-model:show="meetScheduleDialogOpen"
      :mask-closable="false"
      :close-on-esc="!meetScheduleSaving"
      @after-leave="meetScheduleKey = ''"
    >
      <NCard class="profile-dialog" title="Meet 课程表" :bordered="false" role="dialog" aria-modal="true">
        <p class="dialog-description">
          创建具备所需权限的 API，将密钥填入下方。绑定后，作业及完成状态会与 Meet 课程表同步。
        </p>
        <div class="binding-guide-entry meet-guide-entry">
          <span><NIcon><HelpCircleOutline /></NIcon>还没有MeetSchedule Key？</span>
          <NButton text type="primary" :disabled="meetScheduleSaving" @click="meetScheduleGuideOpen = true">
            查看绑定教程 <NIcon><ChevronForwardOutline /></NIcon>
          </NButton>
        </div>
        <NForm label-placement="top" :disabled="meetScheduleSaving">
          <NFormItem label="MeetSchedule Key">
            <NInput
              v-model:value="meetScheduleKey"
              type="password"
              show-password-on="click"
              placeholder="请输入同步密钥"
            />
          </NFormItem>
        </NForm>
        <div class="dialog-actions">
          <div class="dialog-primary-actions">
            <NButton :disabled="meetScheduleSaving" @click="meetScheduleDialogOpen = false">取消</NButton>
            <NButton type="primary" :loading="meetScheduleSaving" :disabled="!canSaveMeetSchedule" @click="saveMeetScheduleSettings">绑定</NButton>
          </div>
        </div>
      </NCard>
    </NModal>

    <NModal v-model:show="meetScheduleGuideOpen" :mask-closable="false">
      <NCard class="profile-dialog meet-binding-guide-dialog" title="Meet 课程表使用说明" :bordered="false" role="dialog" aria-modal="true">
        <p class="binding-guide-intro">完成下面三步，即可连接 Meet 课程表。</p>
        <ol class="binding-guide-steps">
          <li>
            <header class="binding-guide-step-heading">
              <b>1</b>
              <div><strong>下载 Meet 课程表</strong><span>访问官网获取下载方式</span></div>
            </header>
            <div class="meet-guide-copy">
              <p>官网：<a href="https://meetschedule.top/" target="_blank" rel="noopener noreferrer">meetschedule.top <NIcon><ChevronForwardOutline /></NIcon></a></p>
              <p>QQ 群：</p>
              <div class="bot-number-copy meet-group-copy">
                <input ref="meetScheduleGroupInput" :value="MEET_SCHEDULE_GROUP" aria-label="Meet 课程表 QQ 群号" readonly @click="selectNumber(meetScheduleGroupInput)" />
                <CopyButton label="复制 Meet 课程表 QQ 群号" @click="copyNumber(meetScheduleGroupInput)" />
              </div>
            </div>
          </li>
          <li>
            <header class="binding-guide-step-heading">
              <b>2</b>
              <div><strong>创建 API 并设置权限</strong><span>打开 App → 我的 → 开放平台 API → 创建 API</span></div>
            </header>
            <div class="meet-guide-copy">
              <p>创建时必须包含以下全部权限：</p>
              <ul class="meet-permission-list">
                <li>读取课表</li>
                <li>读取课程 / 事件 / 调停课 / 待办</li>
                <li>新建 / 修改 / 删除课程 / 事件 / 调停课 / 待办</li>
              </ul>
            </div>
          </li>
          <li>
            <header class="binding-guide-step-heading">
              <b>3</b>
              <div><strong>填写密钥并绑定</strong><span>返回设置窗口完成连接</span></div>
            </header>
            <p class="meet-guide-copy">复制创建的 API 密钥，关闭本教程，粘贴到“MeetSchedule Key”输入框并点击“绑定”。</p>
          </li>
        </ol>
        <div class="dialog-actions"><NButton type="primary" @click="meetScheduleGuideOpen = false">我知道了</NButton></div>
      </NCard>
    </NModal>

    <NModal
      v-model:show="bindDialogOpen"
      preset="dialog"
      :title="`绑定${selectedPlatform?.name ?? '学习平台'}`"
      positive-text="确认绑定"
      negative-text="取消"
      :loading="bindLoading"
      :negative-button-props="{ disabled: bindLoading }"
      :closable="false"
      :mask-closable="!bindLoading"
      :close-on-esc="!bindLoading"
      @positive-click="submitPlatformBinding"
      @before-leave="clearChaoxingCredentials"
    >
      <template v-if="selectedPlatform?.name === '学习通'">
        <NP>请使用学习通账号和密码绑定。服务端会加密保存凭据，以便登录过期后重新认证。</NP>
        <NForm label-placement="top" :disabled="bindLoading">
          <NFormItem label="学习通账号" :label-props="{ for: 'chaoxing-username' }">
            <NInput
              v-model:value="chaoxingCredentials.username"
              :input-props="{ id: 'chaoxing-username', autocomplete: 'username' }"
            />
          </NFormItem>
          <NFormItem label="学习通密码" :label-props="{ for: 'chaoxing-password' }">
            <NInput
              v-model:value="chaoxingCredentials.password"
              type="password"
              show-password-on="click"
              :input-props="{ id: 'chaoxing-password', autocomplete: 'current-password' }"
            />
          </NFormItem>
        </NForm>
      </template>
      <NP v-else>使用当前重邮统一认证身份绑定{{ selectedPlatform?.name }}，无需再次输入账号和密码。</NP>
    </NModal>
  </div>
</template>

<style scoped>
.profile-main { width: min(1180px, calc(100% - 48px)); padding: 34px 0 64px; }
.page-heading { margin-bottom: 24px; }
.page-heading > span { display: inline-block; padding: 4px 10px; border: 1px solid var(--primary-border); border-radius: 999px; color: var(--primary-text); background: var(--primary-soft); font-size: 11.5px; font-weight: 700; }
.page-heading h1 { margin: 10px 0 0; color: var(--text-strong); font-size: clamp(28px, 3vw, 36px); font-weight: 800; letter-spacing: -0.8px; }
.page-heading p { margin: 8px 0 0; color: var(--text-secondary); font-size: 14.5px; }

.profile-grid { display: grid; grid-template-columns: 296px minmax(0, 1fr); align-items: start; gap: 20px; }
.profile-sidebar { position: sticky; top: 84px; display: grid; gap: 12px; }
.identity-card,
.profile-card,
.privacy-strip { border: 1px solid var(--line); border-radius: 20px; background: var(--surface-card); box-shadow: var(--shadow); backdrop-filter: blur(14px); }

.identity-card { position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; padding: 34px 22px 22px; text-align: center; }
.identity-banner { position: absolute; inset: 0 0 auto; height: 74px; background: linear-gradient(135deg, rgba(59, 130, 246, 0.18), rgba(99, 102, 241, 0.14)); border-bottom: 1px solid var(--line-soft); }
.profile-avatar { position: relative; z-index: 1; width: 76px; height: 76px; display: flex; align-items: center; justify-content: center; border: 4px solid var(--surface-card-solid); border-radius: 22px; color: white; background: linear-gradient(135deg, #3b82f6, #4f46e5); box-shadow: 0 12px 24px -4px rgba(37, 99, 235, 0.36); font-size: 28px; font-weight: 800; }
.identity-card h2 { margin: 14px 0 0; color: var(--text-strong); font-size: 20px; font-weight: 750; }
.identity-subtitle { margin: 4px 0 0; color: var(--text-tertiary); font-size: 12px; }
.identity-stats { width: 100%; display: grid; grid-template-columns: 1fr 1fr; margin: 20px 0 0; border-top: 1px solid var(--line-soft); padding: 16px 0 2px; }
.identity-stats div { display: grid; gap: 4px; }
.identity-stats div + div { border-left: 1px solid var(--line-soft); }
.identity-stats strong { color: var(--text-strong); font-size: 22px; font-weight: 800; }
.identity-stats span { color: var(--text-tertiary); font-size: 12px; font-weight: 500; }

.profile-content { display: grid; gap: 20px; }
.profile-card { overflow: hidden; padding: 24px; }
.profile-card > header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding-bottom: 18px; border-bottom: 1px solid var(--line-soft); }
.profile-card header span { color: var(--primary-text); font-size: 11px; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; }
.profile-card h2 { margin: 4px 0 0; color: var(--text-strong); font-size: 19px; font-weight: 750; }
.profile-card header p { margin: 5px 0 0; color: var(--text-secondary); font-size: 13px; }
.platform-card > header > strong { border-radius: 999px; padding: 6px 12px; color: var(--primary-text); background: var(--primary-soft); font-size: 12px; font-weight: 700; white-space: nowrap; }

.platform-list { display: grid; }
.platform-list article { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 15px; min-height: 82px; border-top: 1px solid var(--line-soft); padding: 10px 8px; margin: 0 -8px; border-radius: 12px; transition: background-color 0.16s ease; }
.platform-list article:first-child { border-top: 0; margin-top: 6px; }
.platform-list article:hover { background: var(--surface-hover); }
.platform-logo { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 13px; color: white; font-size: 17px; font-weight: 750; box-shadow: var(--shadow-xs); }
.platform-logo.cqupt { background: linear-gradient(135deg, #3b82f6, #1d4ed8); }
.platform-logo.chaoxing { background: linear-gradient(135deg, #f43f5e, #be123c); }
.platform-logo.yuketang { background: linear-gradient(135deg, #10b981, #047857); }
.platform-copy { min-width: 0; display: grid; gap: 5px; }
.platform-copy > strong { color: var(--text-strong); font-size: 15px; font-weight: 700; }
.status-text { display: inline-flex; align-items: center; gap: 7px; color: var(--text-tertiary); font-size: 12px; font-weight: 600; }
.status-text i { width: 7px; height: 7px; border-radius: 50%; background: var(--text-disabled); }
.status-text.connected { color: var(--success-text); }
.status-text.connected i { background: var(--success-text); box-shadow: 0 0 0 3px var(--success-container); }
.status-text.warning { color: var(--warning-text); }
.status-text.warning i { background: var(--warning-text); box-shadow: 0 0 0 3px var(--warning-container); }
.platform-actions { display: flex; gap: 8px; }

.services-card > header { align-items: center; border-bottom: 0; padding-bottom: 6px; }
.service-grid { padding-top: 14px; }
.service-item { min-width: 0; height: 100%; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 14px; border: 1px solid var(--line); border-radius: 16px; padding: 18px; color: inherit; background: var(--surface-subtle); font: inherit; text-align: left; transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease; }
.service-item:hover { transform: translateY(-2px); box-shadow: var(--shadow-hover); border-color: var(--primary-border); }
.service-icon { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 12px; font-size: 20px; }
.service-icon.key { color: var(--warning-text); background: var(--warning-container); }
.service-icon.layers { color: var(--success-text); background: var(--success-container); }
.service-icon.calendar { color: var(--primary-text); background: var(--primary-soft); }
.service-item > div { width: 100%; min-width: 0; display: grid; gap: 5px; }
.service-item > div strong { color: var(--text-strong); font-size: 14.5px; font-weight: 700; }
.service-item > div span { overflow: hidden; color: var(--text-secondary); font-size: 12.5px; text-overflow: ellipsis; white-space: nowrap; }
.service-item > div small { color: var(--text-tertiary); font-size: 11.5px; line-height: 1.5; }

.privacy-strip { display: flex; align-items: flex-start; gap: 14px; padding: 18px 20px; color: var(--text-secondary); box-shadow: none; background: var(--surface-subtle); }
.privacy-strip :deep(.n-icon) { flex: 0 0 auto; color: var(--primary-text); font-size: 22px; margin-top: 1px; }
.privacy-strip div { display: grid; gap: 4px; }
.privacy-strip strong { color: var(--text-strong); font-size: 13.5px; }
.privacy-strip span { font-size: 12.5px; line-height: 1.65; }

.profile-dialog { width: min(520px, calc(100vw - 28px)); }
.qq-reminder-dialog { width: min(680px, calc(100vw - 28px)); }
.dialog-description { margin: -3px 0 18px; border-radius: 12px; padding: 12px 14px; color: var(--text-secondary); background: var(--surface-soft); font-size: 12.5px; line-height: 1.65; }
.qq-binding-control { width: 100%; display: grid; gap: 8px; }
.binding-guide-entry { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--text-tertiary); font-size: 12px; }
.binding-guide-entry > span { display: inline-flex; align-items: center; gap: 5px; }
.binding-guide-entry > span :deep(.n-icon) { color: var(--primary-text); font-size: 14px; }
.reminder-mode-field { margin-bottom: 20px; }
.reminder-field-label { display: block; margin-bottom: 8px; color: var(--text-strong); font-size: 14px; font-weight: 500; }
.reminder-setting-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.reminder-setting-grid.single-field { grid-template-columns: 1fr; }
.reminder-setting-grid :deep(.n-form-item) { min-width: 0; }
.setting-control { width: 100%; }
.dialog-actions,
.dialog-primary-actions { display: flex; justify-content: flex-end; gap: 9px; }
.dialog-actions.has-unbind { justify-content: space-between; }

.qq-binding-guide-dialog,
.meet-binding-guide-dialog { width: min(720px, calc(100vw - 28px)); }
.qq-binding-guide-dialog .dialog-actions,
.meet-binding-guide-dialog .dialog-actions { margin-top: 18px; }
.meet-guide-entry { margin-bottom: 18px; }
.meet-guide-copy { margin: 12px 0 0; color: var(--text-secondary); font-size: 12px; line-height: 1.8; }
.meet-guide-copy p { margin: 8px 0; }
.meet-guide-copy a { display: inline-flex; align-items: center; color: var(--primary-text); }
.meet-permission-list { display: grid; gap: 6px; margin: 8px 0 0; padding-left: 20px; }
.bot-number-copy.meet-group-copy { flex-wrap: wrap; justify-content: flex-start; margin: 12px 0; }
.binding-guide-intro { margin: -3px 0 18px; color: var(--text-secondary); font-size: 12px; line-height: 1.7; }
.binding-guide-steps { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
.binding-guide-steps > li { border: 1px solid var(--line); border-radius: 14px; padding: 14px; background: var(--surface-subtle); }
.binding-guide-step-heading { display: flex; align-items: center; gap: 10px; }
.binding-guide-step-heading > b { width: 26px; height: 26px; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; color: var(--primary-soft-text); background: var(--primary-soft); font-size: 12px; }
.binding-guide-step-heading > div { min-width: 0; display: grid; gap: 2px; }
.binding-guide-step-heading strong { color: var(--text-strong); font-size: 13px; }
.binding-guide-step-heading span { color: var(--text-tertiary); font-size: 10px; }
.bot-add-methods { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
.bot-add-method { min-width: 0; display: flex; align-items: center; flex-direction: column; border: 1px solid var(--line-soft); border-radius: 12px; padding: 12px; background: var(--surface-elevated); text-align: center; }
.bot-add-method > header { width: 100%; display: flex; align-items: center; justify-content: center; gap: 6px; }
.bot-add-method > header :deep(.n-icon) { color: var(--primary-text); font-size: 17px; }
.bot-add-method > header strong { color: var(--text-strong); font-size: 12px; }
.bot-add-method small { color: var(--text-tertiary); font-size: 9px; line-height: 1.5; }
.bot-qr-link { display: inline-flex; margin: 10px 0 7px; border-radius: 12px; }
.bot-qr-link.interactive:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }
.qr-method img { width: 132px; height: 132px; border: 6px solid #fff; border-radius: 12px; object-fit: cover; transition: transform 0.18s ease, box-shadow 0.18s ease; }
.bot-qr-link.interactive:hover img { box-shadow: 0 8px 20px rgba(23, 105, 232, 0.18); transform: translateY(-2px); }
.number-method { justify-content: center; }
.bot-number-copy { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; margin: 24px 0 20px; }
.bot-number-copy input { width: 154px; min-width: 0; border: 0; padding: 0; outline: 0; color: var(--text-strong); background: transparent; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 23px; font-weight: 750; letter-spacing: 1px; text-align: center; }
.bot-help-command { margin: 12px 0 0 36px; }
.bot-help-command code { border-radius: 8px; padding: 6px 10px; color: var(--primary-soft-text); background: var(--primary-soft); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 13px; font-weight: 750; user-select: all; }
.bot-help-command span,
.binding-guide-step-copy { color: var(--text-secondary); font-size: 10px; line-height: 1.65; }
.binding-guide-step-copy { margin: 9px 0 0 36px; }
@media (max-width: 900px) {
  .profile-grid { grid-template-columns: 1fr; }
  .profile-sidebar { position: static; }
  .identity-card { position: static; align-items: center; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 5px 16px; text-align: left; }
  .profile-avatar { width: 60px; height: 60px; border-radius: 17px; font-size: 22px; }
  .identity-card h2 { margin: 0; }
  .identity-stats { grid-column: 1 / -1; }
}

@media (max-width: 720px) {
  .profile-sidebar { display: contents; }
  .profile-account-actions { order: 1; margin-top: 12px; }
}

@media (max-width: 680px) {
  .profile-main { width: min(100% - 20px, 1180px); padding: 24px 0 44px; }
  .page-heading h1 { font-size: 30px; }
  .profile-grid,
  .profile-content { gap: 12px; }
  .identity-card { display: flex; align-items: center; text-align: center; }
  .identity-card h2 { margin: 16px 0 0; }
  .profile-card { padding: 17px 14px; }
  .profile-card > header { align-items: flex-start; }
  .platform-list article { gap: 11px; padding: 13px 0; }
  .platform-logo { width: 40px; height: 40px; }
  .platform-copy > strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .status-text { white-space: nowrap; }
  .platform-actions { min-width: 0; justify-self: end; }
}

@media (max-width: 520px) {
  .binding-guide-entry { align-items: flex-start; flex-direction: column; gap: 5px; }
  .bot-add-methods { grid-template-columns: 1fr; }
  .reminder-setting-grid { grid-template-columns: 1fr; gap: 0; }
  .dialog-actions { display: block; }
  .dialog-actions.has-unbind { display: flex; align-items: stretch; flex-direction: column-reverse; gap: 10px; }
  .dialog-primary-actions { display: grid; grid-template-columns: 1fr 1fr; }
}

.reminder-mode-description { color: var(--text-secondary); font-size: 12px; line-height: 1.5; }
</style>
