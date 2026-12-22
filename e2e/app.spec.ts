import { expect, test, type Page } from '@playwright/test'
import type { IcsSubscription } from '../src/api/types'

const user = {
  name: '测试用户',
  ics_url_count: 0,
  is_bound_meetschedule: false,
  qqpush_config: { qqchan_id: 'demo', qq_push_at: '07:00:00', qq_push_scope: 24, qq_push_strategy: 'scheduled' },
}
const homework = {
  id: 'test', title: '二叉树遍历', course_name: '数据结构', platform: '学习通',
  deadline: '2026-12-22T20:00:00+08:00', done: false, url: null,
}
const nextHomework = { ...homework, id: 'next', title: '图的遍历', platform: '雨课堂', deadline: '2026-12-23T20:00:00+08:00' }

test.beforeEach(async ({ page }) => {
  // 所有账号操作和外部服务都留在模拟环境内，未声明的接口禁止透传。
  await page.route('**/api/**', (route) => route.abort())
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: user }))
  await page.route('**/api/platform/*/valid_cookie', (route) => route.fulfill({ json: null }))
  await page.route('**/api/homework', (route) => route.fulfill({
    json: { count: 2, homeworks: [nextHomework, homework], last_refresh_time: null },
  }))
})

async function openLogin(page: Page) {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401 }))
  await page.route('**/api/auth/refresh', (route) => route.fulfill({ status: 422 }))
  await page.goto('/')
  await expect(page.getByRole('tab', { name: '扫码登录' })).toBeEnabled()
}

test('登录前须确认隐私政策，密码保留空格，主题跨页面保留', async ({ page }) => {
  await openLogin(page)
  const logo = page.getByRole('img', { name: '聚合截止线' })
  await expect(logo).toHaveAttribute('src', '/assets/brand/logo-lockup.png')
  const login = page.getByRole('button', { name: '登录', exact: true })
  await expect(login).toBeDisabled()
  await page.getByRole('tab', { name: '扫码登录' }).click()
  await expect(page.getByText('请先阅读并确认隐私政策')).toBeVisible()
  await expect(page.getByRole('button', { name: '隐私政策', exact: true })).toBeVisible()
  await page.getByText('《隐私政策》').click()
  await page.getByRole('button', { name: '我知道了' }).click()
  await page.getByRole('button', { name: '切换主题' }).click()
  await page.getByRole('menuitemradio', { name: '深色模式' }).click()
  await expect(logo).toHaveAttribute('src', '/assets/brand/logo-lockup-header.png')
  await page.getByLabel('统一认证码').fill(' 20260001 ')
  await page.getByLabel('密码', { exact: true }).fill(' 示例 ')
  await page.getByRole('checkbox').check()
  await page.route('**/api/auth/login', (route) => route.fulfill({ json: { name: user.name } }))
  const sent = page.waitForRequest('**/api/auth/login')
  await login.click()
  expect((await sent).postDataJSON()).toEqual({ username: '20260001', password: ' 示例 ' })
  await expect(page).toHaveURL(/\/home$/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(logo).toHaveAttribute('src', '/assets/brand/logo-lockup-header.png')
  await expect(page.getByRole('link', { name: user.name })).toBeVisible()
})

test('扫码轮询读取最新清除密码选项，过期后允许重新获取', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 })
  const checks: boolean[] = []
  let sessions = 0
  await page.route('**/api/auth/qrcode_login', (route) => {
    if (route.request().method() === 'GET') {
      return route.fulfill({ json: { session_id: String(++sessions), qrcode_url: 'https://example.org/demo' } })
    }
    checks.push(route.request().postDataJSON().clear_password)
    return route.fulfill({ json: sessions > 1 ? { name: user.name } : { detail: checks.length === 1 ? '2' : '3' } })
  })
  await openLogin(page)
  await page.getByRole('checkbox').check()
  await page.getByRole('tab', { name: '扫码登录' }).click()
  await expect(page.getByText('已扫码，请在手机上确认登录…')).toBeVisible()
  await page.getByRole('checkbox', { name: /扫码登录后清除/ }).check()
  await page.getByRole('button', { name: '刷新二维码' }).click()
  await expect(page).toHaveURL(/\/home$/)
  expect(checks).toEqual([false, true, true])
})

test('系统主题变化时同步切换关于页标志，版本服务不可用时仍能查看隐私政策', async ({ page }) => {
  await page.route('**/api/version', (route) => route.fulfill({ status: 503 }))
  await page.goto('/about')
  await expect(page.getByText('暂时无法获取')).toBeVisible()
  const logo = page.getByRole('img', { name: '聚合截止线' })
  await expect(logo).toHaveAttribute('src', '/assets/brand/logo-lockup.png')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(logo).toHaveAttribute('src', '/assets/brand/logo-lockup-header.png')
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', '/assets/brand/logo-mark.png')
  await page.getByRole('button', { name: '查看隐私政策' }).click()
  await expect(page.getByRole('dialog', { name: '隐私政策' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: '聚合截止线首页' }).click()
  await expect(page.getByRole('heading', { name: '作业总览' })).toBeVisible()
})

test('优先关注完成后切换到下一项，列表、月历和按平台刷新保持同步', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+08:00'))
  await page.route('**/api/homework/test/complete', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/homework/refresh*', (route) => route.fulfill({ json: ['部分课程同步失败'] }))
  await page.goto('/home')
  await page.getByRole('combobox', { name: '选择平台' }).click()
  await page.getByRole('option', { name: '学习通' }).click()
  const request = page.waitForRequest('**/api/homework/refresh*')
  await page.getByRole('button', { name: '刷新学习通' }).click()
  expect(new URL((await request).url()).searchParams.get('platform')).toBe('学习通')
  await expect(page.getByText('平台刷新失败：部分课程同步失败')).toBeVisible()
  const priority = page.getByRole('region', { name: '优先关注' })
  await priority.getByRole('button', { name: '标记完成：二叉树遍历' }).click()
  await expect(priority.getByText(nextHomework.title)).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  await page.getByRole('tab', { name: /已完成/ }).click()
  await expect(page.getByRole('article')).toHaveCount(1)
  const trigger = page.getByRole('button', { name: '日历视图' })
  await trigger.click()
  const calendar = page.getByRole('dialog')
  await expect(calendar.getByRole('button', { name: '2026-12-22，1 项作业' })).toHaveAttribute('aria-pressed', 'true')
  await expect(calendar.getByText('已完成', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  const shortcut = page.getByRole('button', { name: '查看完整日历' })
  await shortcut.click()
  await calendar.getByRole('button', { name: '关闭' }).click()
  await expect(shortcut).toBeFocused()
  await page.getByRole('button', { name: '撤销完成：二叉树遍历' }).click()
  await expect(priority.getByText(homework.title)).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
})

test('小屏下重新绑定学习通，QQ 解绑可用 Esc 取消，提醒范围必须为正整数', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 660 })
  await page.route('**/api/platform/*/valid_cookie', (route) => route.fulfill({ json: false }))
  await page.route('**/api/platform/chaoxing/bind', (route) => route.fulfill({ status: 204 }))
  await page.goto('/profile')
  await page.getByRole('button', { name: '重新绑定学习通' }).click()
  await page.getByLabel('学习通账号').fill(' demo ')
  await page.getByLabel('学习通密码').fill(' 123 ')
  const binding = page.waitForRequest('**/api/platform/chaoxing/bind')
  await page.getByRole('button', { name: '确认绑定' }).click()
  expect((await binding).postDataJSON()).toEqual({ username: 'demo', password: ' 123 ' })
  await expect(page.getByText('连接正常')).toBeVisible()
  await page.getByRole('button', { name: '设置 QQ 机器人提醒' }).click()
  const unbind = page.getByRole('button', { name: '解绑 QQ 机器人提醒', exact: true })
  await unbind.click()
  await page.keyboard.press('Escape')
  await expect(unbind).toBeVisible()
  await page.getByLabel('临期范围（小时）').fill('0')
  await expect(page.getByRole('button', { name: '保存' })).toBeDisabled()
  await page.getByLabel('临期范围（小时）').fill('12')
  await page.getByLabel('推送时刻').fill('08:15')
  await page.route('**/api/qqpush/configure', (route) => route.fulfill({ status: 204 }))
  const saving = page.waitForRequest('**/api/qqpush/configure')
  await page.getByRole('button', { name: '保存' }).click()
  expect((await saving).postDataJSON()).toEqual({ ...user.qqpush_config, qq_push_scope: 12, qq_push_at: '08:15:00' })
  await expect(page.getByText(/已绑定.*08:15/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('ICS 批量创建保留成功项，重试只发送失败项，关闭后无法再复制凭据', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.execCommand = () => false
  })
  let attempts = 0
  const entries: IcsSubscription[] = []
  await page.route('**/api/ics/subscription', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: entries })
    attempts++
    if (attempts === 2) return route.fulfill({ status: 422, json: { detail: '暂不可用' } })
    const item = {
      id: 'item-' + attempts, created_at: new Date().toISOString(),
      fetch_count: 0, last_fetched_at: '1970-01-01T08:00:00+08:00',
    }
    entries.push(item)
    return route.fulfill({ json: { ...item, token: 'demo-' + attempts } })
  })
  await page.goto('/profile')
  const settings = page.getByRole('button', { name: '设置 ICS 日历订阅' })
  await settings.click()
  await page.getByRole('checkbox', { name: '雨课堂' }).uncheck()
  await page.getByRole('button', { name: '创建 2 条链接' }).click()
  await expect(page.getByRole('tab', { name: '我的订阅（1）' })).toBeEnabled()
  await expect(page.getByText(/尚未拉取$/)).toBeVisible()
  await page.getByRole('tab', { name: '新建订阅' }).click()
  await expect(page.getByRole('checkbox', { name: '学习通' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: '学在重邮' })).not.toBeChecked()
  await page.getByRole('button', { name: '创建并复制链接' }).click()
  await expect(page.getByLabel('订阅链接', { exact: true })).toHaveValue(new RegExp(`/demo-3.ics[?]platform=${encodeURIComponent('学习通')}$`))
  entries[0].fetch_count = 1
  entries[0].last_fetched_at = new Date().toISOString()
  await page.getByRole('button', { name: '刷新统计' }).click()
  await expect(page.getByText(/拉取 1 次 · 最近/)).toBeVisible()
  await expect(page.getByRole('button', { name: /复制.*订阅链接/ })).toHaveCount(2)
  await page.getByRole('button', { name: '撤销 订阅 #item-1' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '撤销 订阅 #item-1' })).toBeVisible()
  await page.keyboard.press('Escape')
  await settings.click()
  await expect(page.getByText('#item-1')).toBeVisible()
  await expect(page.getByRole('button', { name: /复制.*订阅链接/ })).toHaveCount(0)
  await page.route('**/api/ics/subscription/item-1', (route) => route.fulfill({ status: 204 }))
  await page.getByRole('button', { name: '撤销 订阅 #item-1' }).click()
  await page.getByRole('button', { name: '确认撤销 订阅 #item-1' }).click()
  await expect(page.getByRole('tab', { name: '我的订阅（1）' })).toBeVisible()
  expect(attempts).toBe(3)
})

test('注销需等待十秒且确认文字完全一致，重新打开后清空输入', async ({ page }) => {
  await page.goto('/profile')
  const trigger = page.getByRole('button', { name: '注销账户' })
  const input = page.getByLabel('请完整输入以下文字以确认注销')
  await trigger.click()
  await input.fill('确认删除测试用户用户的所有信息')
  await expect(page.getByRole('button', { name: /请等待/ })).toBeDisabled()
  await page.getByRole('button', { name: '取消' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await trigger.click()
  await expect(input).toHaveValue('')
  await input.fill('确认删除')
  const confirm = page.getByRole('button', { name: '确认删除账户数据' })
  await expect(confirm).toBeDisabled({ timeout: 15000 })
  await input.fill('确认删除测试用户用户的所有信息')
  await expect(confirm).toBeEnabled()
  await page.getByRole('button', { name: '取消' }).click()
})
