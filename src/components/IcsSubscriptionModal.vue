<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  NAlert, NButton, NCheckbox, NCheckboxGroup, NEmpty, NFlex, NIcon,
  NIconWrapper, NList, NListItem, NModal, NPopconfirm, NSpin, NTabPane, NTabs, NText, NThing, useMessage,
} from 'naive-ui'
import { CalendarOutline, CopyOutline, LinkOutline, RefreshOutline, TrashOutline } from '@vicons/ionicons5'
import { ApiError, isAuthenticationError } from '../api/client'
import { getIcsFeedUrl, icsApi } from '../api/ics'
import type { IcsSubscription, IcsSubscriptionCreated, PlatformName } from '../api/types'
import { PLATFORM_META } from '../domain/platform'
import { copyText } from '../utils/clipboard'

const props = defineProps<{
  show: boolean
  count: number
  unboundPlatforms: readonly PlatformName[]
}>()
const emit = defineEmits<{
  'update:show': [value: boolean]
  'update:count': [value: number]
  error: [error: unknown, fallback: string]
}>()
const message = useMessage()
const activeTab = ref<string | number>()
const subscriptions = ref<IcsSubscription[]>([])
const totalFetches = computed(() => subscriptions.value.reduce((sum, item) => sum + item.fetch_count, 0))
const platformNames = PLATFORM_META.map(({ name }) => name)
const selectedPlatforms = ref([...platformNames])
const selectedUnbound = computed(() => selectedPlatforms.value.filter((name) => props.unboundPlatforms.includes(name)))
const linkTargets = computed(() => selectedPlatforms.value.length === platformNames.length
  ? [{ platform: 'all' as const, scope: '全部平台' }]
  : selectedPlatforms.value.map((platform) => ({ platform, scope: platform })),
)
const createdLinks = ref<Record<string, { url: string; scope: string }>>({})
const loading = ref(false)
const loadFailed = ref(false)
const creating = ref(false)
const revokingId = ref<string | null>(null)
const busy = computed(() => creating.value || revokingId.value !== null)
const changesDisabled = computed(() => loading.value || loadFailed.value || busy.value)
const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
})

function formatDate(value: string): string {
  return dateFormat.format(new Date(value))
}

function setSubscriptions(items: IcsSubscription[]) {
  const activeIds = new Set(items.map((item) => item.id))
  for (const id of Object.keys(createdLinks.value)) {
    if (!activeIds.has(id)) delete createdLinks.value[id]
  }
  subscriptions.value = items
  emit('update:count', items.length)
}

async function loadSubscriptions() {
  if (loading.value || busy.value) return
  loading.value = true
  loadFailed.value = false
  try {
    setSubscriptions(await icsApi.list())
  } catch (error) {
    loadFailed.value = true
    emit('error', error, 'ICS 订阅加载失败')
  } finally {
    loading.value = false
  }
}

async function createSubscriptions() {
  const targets = linkTargets.value
  if (changesDisabled.value || !targets.length) return
  const failed: PlatformName[] = []
  const uncertain: string[] = []
  creating.value = true
  try {
    for (const { platform, scope } of targets) {
      let created: IcsSubscriptionCreated
      try {
        created = await icsApi.create()
        if (!created?.id || !created.token) throw new Error('订阅响应缺少编号或凭据')
      } catch (error) {
        if (error instanceof ApiError && error.status < 500) {
          emit('error', error, `创建${scope}订阅失败`)
          if (isAuthenticationError(error)) return
        } else {
          uncertain.push(scope)
        }
        if (platform !== 'all') failed.push(platform)
        continue
      }

      const { token, ...subscription } = created
      createdLinks.value[subscription.id] = { url: getIcsFeedUrl(token, platform), scope }
      setSubscriptions([subscription, ...subscriptions.value])
      activeTab.value = 'manage'
      if (targets.length === 1) await copySubscription(subscription.id)
    }
  } finally {
    creating.value = false
  }

  if (failed.length) selectedPlatforms.value = failed
  if (uncertain.length) {
    activeTab.value = 'manage'
    message.warning(
      `${uncertain.join('、')}的订阅可能已创建，请先核对列表中的新增记录。如果链接丢失，可撤销对应订阅后重建。`,
      { duration: 8000 },
    )
    await loadSubscriptions()
  } else if (targets.length > 1 && failed.length < targets.length) {
    if (failed.length) message.warning('已保留成功的订阅，请手动复制链接。已勾选失败的平台，可直接重试。')
    else message.info('请逐条复制新建的订阅链接，分别添加到日历。')
  }
}

async function revokeSubscription(id: string) {
  if (changesDisabled.value) return
  revokingId.value = id
  try {
    await icsApi.revoke(id)
    setSubscriptions(subscriptions.value.filter((item) => item.id !== id))
    message.success('订阅已撤销，对应链接已失效')
  } catch (error) {
    emit('error', error, '撤销 ICS 订阅失败')
  } finally {
    revokingId.value = null
  }
}

async function copySubscription(id: string) {
  const link = createdLinks.value[id]
  if (!link) return
  if (await copyText(link.url)) message.success(`${link.scope}订阅链接已复制`)
  else message.error('复制失败，请重试并允许浏览器访问剪贴板')
}

function close() {
  if (busy.value) return
  emit('update:show', false)
}

function clearDialog() {
  activeTab.value = undefined
  createdLinks.value = {}
  selectedPlatforms.value = [...platformNames]
  subscriptions.value = []
}

watch(() => props.show, (show) => {
  if (show) void loadSubscriptions()
}, { immediate: true })
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    aria-label="ICS 日历订阅"
    class="ics-dialog"
    :bordered="false"
    :mask-closable="false"
    :close-on-esc="!busy"
    :closable="!busy"
    content-scrollable
    @update:show="close"
    @after-leave="clearDialog"
  >
    <template #header>
      <NFlex align="center" size="small">
        <NIconWrapper :size="30"><NIcon :size="20"><CalendarOutline /></NIcon></NIconWrapper>
        ICS 日历订阅
      </NFlex>
    </template>

    <NFlex vertical>
      <NAlert v-if="loadFailed" type="warning" :bordered="false">
        {{ subscriptions.length ? '刷新失败，当前显示上次的记录。' : '暂时无法加载订阅。' }}
        <NButton text type="primary" @click="loadSubscriptions">重新加载</NButton>
      </NAlert>

      <NTabs type="segment" :value="activeTab ?? (count ? 'manage' : 'create')" @update:value="activeTab = $event">
        <NTabPane name="create" tab="新建订阅">
          <NFlex vertical size="large">
            <NFlex vertical>
              <NFlex align="center" justify="space-between" size="small">
                <NText strong>选择平台</NText>
                <NText v-if="!linkTargets.length" type="warning">请至少选择一个平台</NText>
                <NText v-else-if="linkTargets.length === 1" depth="3">
                  {{ linkTargets[0].scope }} · 1 条链接
                </NText>
                <NText v-else depth="3">{{ linkTargets.length }} 条链接 · 分别添加</NText>
              </NFlex>
              <NCheckboxGroup v-model:value="selectedPlatforms" size="small" :disabled="busy || loading" aria-label="选择订阅平台">
                <NFlex justify="space-around" :size="0">
                  <NCheckbox v-for="name in platformNames" :key="name" :value="name">{{ name }}</NCheckbox>
                </NFlex>
              </NCheckboxGroup>
              <NAlert v-if="selectedUnbound.length" type="info" :bordered="false">
                {{ selectedUnbound.length === platformNames.length ? '所有平台' : selectedUnbound.join('、') }}尚未绑定。可先订阅，绑定并同步后，原链接就会显示对应作业。
              </NAlert>
            </NFlex>
            <NFlex vertical size="small">
              <NText depth="2">
                <NText strong>一条链接只能用在一处。</NText>多个日历共用时，每次作业刷新后只有最先同步的日历能收到更新。分享给别人或添加到其他日历时，请另建链接。
              </NText>
              <NButton
                block
                type="primary"
                size="large"
                :loading="creating"
                :disabled="changesDisabled || !linkTargets.length"
                @click="createSubscriptions"
              >
                <template #icon><NIcon><LinkOutline /></NIcon></template>
                {{ linkTargets.length > 1 ? `创建 ${linkTargets.length} 条链接` : '创建并复制链接' }}
              </NButton>
            </NFlex>
          </NFlex>
        </NTabPane>

        <NTabPane name="manage" :tab="`我的订阅（${count}）`">
          <NFlex vertical size="small">
            <NAlert v-if="Object.keys(createdLinks).length" type="info" :bordered="false" role="status">
              请及时复制新链接，关闭弹窗后无法再查看。
            </NAlert>
            <NFlex v-if="loading && !subscriptions.length" justify="center">
              <NSpin size="small" />
            </NFlex>
            <NFlex v-else-if="subscriptions.length && !loadFailed" align="center" justify="space-between" size="small" :wrap="false">
              <NText depth="3">合计拉取 {{ totalFetches }} 次</NText>
              <NButton
                circle
                quaternary
                size="small"
                aria-label="刷新统计"
                title="刷新统计"
                :loading="loading"
                :disabled="busy || loading"
                @click="loadSubscriptions"
              >
                <template #icon><NIcon><RefreshOutline /></NIcon></template>
              </NButton>
            </NFlex>
            <NEmpty v-else-if="!loadFailed" description="暂无订阅">
              <template #extra>
                <NButton secondary type="primary" @click="activeTab = 'create'">新建订阅</NButton>
              </template>
            </NEmpty>
            <NList v-if="subscriptions.length" size="small">
              <NListItem v-for="subscription in subscriptions" :key="subscription.id">
                <NThing>
                  <template #header>
                    <NFlex align="center" size="small">
                      <NText strong>{{ createdLinks[subscription.id]?.scope ?? '订阅' }}</NText>
                      <NText depth="3">#{{ subscription.id.slice(-8) }}</NText>
                    </NFlex>
                  </template>
                  <template #header-extra>
                    <NFlex align="center" size="small" :wrap="false">
                      <NButton
                        v-if="createdLinks[subscription.id]"
                        size="small"
                        secondary
                        type="primary"
                        :disabled="busy"
                        :aria-label="`复制${createdLinks[subscription.id].scope}订阅链接 #${subscription.id.slice(-8)}`"
                        @click="copySubscription(subscription.id)"
                      >
                        <template #icon><NIcon><CopyOutline /></NIcon></template>
                        复制
                      </NButton>
                      <NPopconfirm
                        positive-text="撤销"
                        negative-text="取消"
                        :positive-button-props="{ type: 'error', loading: revokingId === subscription.id }"
                        :negative-button-props="{ disabled: busy }"
                        @positive-click="revokeSubscription(subscription.id)"
                      >
                        <template #trigger>
                          <NButton
                            circle
                            quaternary
                            size="small"
                            type="error"
                            title="撤销订阅"
                            :aria-label="`撤销订阅 #${subscription.id.slice(-8)}`"
                            :disabled="changesDisabled"
                            :loading="revokingId === subscription.id"
                          >
                            <template #icon><NIcon><TrashOutline /></NIcon></template>
                          </NButton>
                        </template>
                        撤销订阅 #{{ subscription.id.slice(-8) }}？链接将立即失效。
                      </NPopconfirm>
                    </NFlex>
                  </template>
                  <template #description>
                    <NFlex vertical :size="2">
                      <NText depth="3">创建于 {{ formatDate(subscription.created_at) }}</NText>
                      <NText v-if="subscription.fetch_count > 0" depth="3">
                        拉取 {{ subscription.fetch_count }} 次
                        <template v-if="subscription.last_fetched_at"> · 最近 {{ formatDate(subscription.last_fetched_at) }}</template>
                      </NText>
                      <NText v-else depth="3">尚未拉取</NText>
                    </NFlex>
                  </template>
                </NThing>
              </NListItem>
            </NList>
            <NText v-if="subscriptions.length" depth="3">日历应用决定多久检查一次。即使作业没有变化，每次检查也会计入拉取次数。</NText>
          </NFlex>
        </NTabPane>
      </NTabs>
    </NFlex>
  </NModal>
</template>

<style scoped>
:global(.ics-dialog) { width: min(600px, calc(100vw - 28px)); max-height: calc(100dvh - 48px); }
@media (max-width: 480px) {
  :global(.ics-dialog) { max-height: calc(100dvh - 28px); }
}
</style>
