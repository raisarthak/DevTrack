import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, setUnauthorizedHandler } from './api'

describe('api service', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
    setUnauthorizedHandler(null)
  })

  it('returns parsed JSON on successful GET request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: [{ id: '1' }] }),
      })
    )

    const result = await api.get('/projects')
    expect(result.success).toBe(true)
    expect(result.data).toHaveLength(1)
  })

  it('throws API message on HTTP error response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({
          success: false,
          message: 'Cannot delete project because it still has associated tasks.',
        }),
      })
    )

    await expect(api.delete('/projects/1')).rejects.toThrow(
      'Cannot delete project because it still has associated tasks.'
    )
  })

  it('marks network failures with isNetworkError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    )

    await expect(api.get('/projects')).rejects.toMatchObject({
      message: 'Unable to reach the server.',
      isNetworkError: true,
    })
  })

  it('registers a user via api.register and surfaces 409 errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          message: 'User registered successfully.',
          data: { id: 'u1', name: 'Sarthak', email: 'sarthak@example.com' },
        }),
      })
    )

    const res = await api.register({
      name: 'Sarthak',
      email: 'sarthak@example.com',
      password: 'DevTrack123',
    })
    expect(res.success).toBe(true)
    expect(res.data.email).toBe('sarthak@example.com')

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({
          success: false,
          message: 'An account with this email already exists.',
        }),
      })
    )

    await expect(
      api.register({
        name: 'Sarthak',
        email: 'sarthak@example.com',
        password: 'DevTrack123',
      })
    ).rejects.toThrow('An account with this email already exists.')
  })

  it('logs in a user via api.login and surfaces 401 errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          message: 'Login successful.',
          data: {
            user: { id: 'u1', name: 'Sarthak', email: 'sarthak@example.com' },
            token: 'jwt-token',
          },
        }),
      })
    )

    const res = await api.login({
      email: 'sarthak@example.com',
      password: 'DevTrack123',
    })
    expect(res.success).toBe(true)
    expect(res.data.token).toBe('jwt-token')

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          message: 'Invalid email or password.',
        }),
      })
    )

    await expect(
      api.login({ email: 'sarthak@example.com', password: 'wrong' })
    ).rejects.toThrow('Invalid email or password.')
  })

  it('attaches Bearer token from sessionStorage on protected requests only', async () => {
    sessionStorage.setItem('devtrack_token', 'my-secret-jwt')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: [] }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await api.get('/projects')
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
      'Bearer my-secret-jwt'
    )

    await api.login({ email: 'a@b.com', password: 'DevTrack123' })
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBeUndefined()
  })

  it('invokes unauthorizedHandler on 401 for protected requests but not login', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ success: false, message: 'Unauthorized' }),
      })
    )

    await expect(api.login({ email: 'a@b.com', password: 'bad' })).rejects.toThrow(
      'Unauthorized'
    )
    expect(onUnauthorized).not.toHaveBeenCalled()

    await expect(api.get('/projects')).rejects.toThrow('Unauthorized')
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('supports time tracker API methods with query filters', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: [] }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await api.getTimeEntries({ projectId: 'p1', startDate: '2026-12-01' })
    expect(fetchMock.mock.calls[0][0]).toContain(
      '/time-entries?projectId=p1&startDate=2026-12-01'
    )

    await api.startTimer({ projectId: 'p1', description: 'Focus' })
    expect(fetchMock.mock.calls[1][0]).toContain('/time-entries/start')
    expect(fetchMock.mock.calls[1][1].method).toBe('POST')

    await api.pauseTimer('e1')
    expect(fetchMock.mock.calls[2][0]).toContain('/time-entries/e1/pause')
    expect(fetchMock.mock.calls[2][1].method).toBe('PATCH')

    await api.deleteTimeEntry('e1')
    expect(fetchMock.mock.calls[3][0]).toContain('/time-entries/e1')
    expect(fetchMock.mock.calls[3][1].method).toBe('DELETE')
  })

  it('forwards optional headers like X-Idempotency-Key in api.post while preserving Auth and Content-Type', async () => {
    sessionStorage.setItem('devtrack_token', 'jwt-abc')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ success: true, data: { id: 'p-1' } }),
    })
    globalThis.fetch = fetchMock

    await api.post(
      '/projects',
      { name: 'Test' },
      { headers: { 'X-Idempotency-Key': 'op-123' } }
    )

    const [, config] = fetchMock.mock.calls[0]
    expect(config.method).toBe('POST')
    expect(config.headers['Content-Type']).toBe('application/json')
    expect(config.headers.Authorization).toBe('Bearer jwt-abc')
    expect(config.headers['X-Idempotency-Key']).toBe('op-123')
  })
})
