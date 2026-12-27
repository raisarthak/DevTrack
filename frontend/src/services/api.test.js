import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'

describe('api service', () => {
  afterEach(() => {
    vi.restoreAllMocks()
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
})
