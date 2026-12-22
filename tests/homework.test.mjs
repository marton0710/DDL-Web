import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runnerImport } from 'vite'

const { module: { getOverview, filterTasks } } = await runnerImport('./src/domain/homework.ts')
const { module: { homeworkApi } } = await runnerImport('./src/api/homework.ts')

// 周日中午，跨周的任务也可能在 24 小时内到期。
const now = new Date(2026, 11, 20, 12).getTime()
const task = (title, hours, extra) => ({
  title, id: title, deadline: hours === null ? null : new Date(now + hours * 3600000).toISOString(),
  platform: '学在重邮', course_name: '软件工程', url: null, done: false, ...extra,
})
const overview = getOverview([
  task('无截止时间', null),
  task('逾期', -1),
  task('已完成未定期', null, { done: true }),
  task('旧作业', -10, { done: true }),
  task('恰好一天', 24, { platform: '雨课堂' }),
  task('明天下午', 25),
  task('API 实验', 1, { platform: '学习通' }),
  task('新作业', -2, { done: true }),
], now)

test('先显示待截止作业，区分逾期、无日期和已完成，已完成按时间倒序', () => {
  assert.deepEqual(overview.tasks.map((item) => item.title), [
    'API 实验', '恰好一天', '明天下午', '逾期', '无截止时间', '新作业', '旧作业', '已完成未定期',
  ])
  assert.deepEqual(overview.counts, { all: 8, pending: 5, soon: 2, overdue: 1, done: 3 })
  assert.equal(overview.platformCounts.get('学在重邮'), 3)
  assert.equal(overview.priority.title, 'API 实验')
  assert.deepEqual(overview.timeline.map((item) => item.title), ['API 实验'])
})

test('组合筛选支持课程、平台和忽略大小写的关键词，不改变全局统计', () => {
  const filters = { status: 'pending', platform: '学习通', course: '软件工程', keyword: ' api ' }
  const select = (changes) => filterTasks(overview.tasks, { ...filters, ...changes }).map((item) => item.title)
  assert.deepEqual(select({}), ['API 实验'])
  assert.deepEqual(select({ platform: '雨课堂' }), [])
  assert.deepEqual(select({ course: '数据结构' }), [])
  assert.deepEqual(select({ status: 'soon', platform: 'all', keyword: '软件' }), ['API 实验', '恰好一天'])
  assert.equal(overview.tasks.length, 8)
})

test('全局和单平台刷新使用不同查询参数，完成请求携带原始作业编号和布尔值', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json([]))
  await homeworkApi.refresh()
  await homeworkApi.refresh('雨课堂')
  await homeworkApi.setCompleted('id/a', false)
  assert.deepEqual(fetch.mock.calls.map(({ arguments: [url, init] }) => [url, init.method, init.body]), [
    ['/api/homework/refresh', 'POST', undefined],
    [`/api/homework/refresh?platform=${encodeURIComponent('雨课堂')}`, 'POST', undefined],
    ['/api/homework/id%2Fa/complete', 'POST', '{"is_complete":false}'],
  ])
})
