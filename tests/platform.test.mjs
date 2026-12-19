import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runnerImport } from 'vite'

const { module: { platformApi } } = await runnerImport('./src/api/platform.ts')
const { module: { formatUpdatedAt } } = await runnerImport('./src/utils/homework.ts')

const noContent = () => new Response(null, { status: 204 })

for (const [name, slug] of [['学在重邮', 'xzcy'], ['雨课堂', 'yuketang']]) {
  test(`${name}使用统一认证，直接提交无请求体的绑定请求`, async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', noContent)
    await platformApi.bindWithIds(name)

    assert.equal(fetch.mock.callCount(), 1)
    const [url, options] = fetch.mock.calls[0].arguments
    assert.equal(url, `/api/platform/${slug}/bind`)
    assert.equal(options.method, 'POST')
    assert.equal(options.credentials, 'include')
    assert.equal(options.body, undefined)
    assert.equal(options.headers.has('Content-Type'), false)
  })
}

test('学习通仅提交账号和原始密码', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', noContent)
  const credentials = { username: 'test-user', password: ' sample ' }
  await platformApi.bindChaoxing({ ...credentials, extra: 'ignored' })

  assert.equal(fetch.mock.callCount(), 1)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.equal(url, '/api/platform/chaoxing/bind')
  assert.equal(options.method, 'POST')
  assert.equal(options.headers.get('Content-Type'), 'application/json')
  assert.deepEqual(JSON.parse(options.body), credentials)
})

test('状态检查和解绑保留中文平台名，区分未绑定、异常和有效', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', noContent)
  for (const [name, validity] of [['学在重邮', null], ['学习通', false], ['雨课堂', true]]) {
    fetch.mock.mockImplementationOnce(() => Response.json(validity))
    assert.equal(await platformApi.getCookieValidity(name), validity)
    await platformApi.unbind(name)

    const prefix = `/api/platform/${encodeURIComponent(name)}`
    const [check, unbind] = fetch.mock.calls.slice(-2)
    assert.equal(check.arguments[0], `${prefix}/valid_cookie`)
    assert.equal(check.arguments[1].method ?? 'GET', 'GET')
    assert.equal(unbind.arguments[0], `${prefix}/unbind`)
    assert.equal(unbind.arguments[1].method, 'POST')
    assert.equal(unbind.arguments[1].body, undefined)
  }
})

test('学习通绑定遇到 401 时仅向绑定接口重发凭据', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', noContent)
  fetch.mock.mockImplementationOnce(() => Response.json({ detail: 'token已过期' }, { status: 401 }))
  const credentials = { username: 'test-user', password: ' sample ' }
  await platformApi.bindChaoxing(credentials)

  const requests = fetch.mock.calls.map(({ arguments: [url, options] }) => [
    url, options.method, options.body === undefined ? undefined : JSON.parse(options.body),
  ])
  const bind = ['/api/platform/chaoxing/bind', 'POST', credentials]
  assert.deepEqual(requests, [bind, ['/api/auth/refresh', 'POST', undefined], bind])
})

test('统一认证过期时保留后端提示，不触发令牌刷新', async (t) => {
  const detail = '请重新登录统一认证'
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({ detail }, { status: 510 }))
  await assert.rejects(platformApi.bindWithIds('雨课堂'), { status: 510, message: detail })
  assert.equal(fetch.mock.callCount(), 1)
})

test('首次同步前按时间戳识别不同偏移量的纪元时间', () => {
  for (const value of [null, '1970-01-01T00:00:00Z', '1970-01-01T08:00:00+08:00']) {
    assert.equal(formatUpdatedAt(value), '尚未同步')
  }
  assert.equal(formatUpdatedAt('invalid'), '时间未知')
  assert.match(formatUpdatedAt('2026-12-19T12:00:00+08:00'), /2026/)
})
