import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'

describe('API cold-start handling', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: vi.fn(() => null) })
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('retries transient GET responses and returns the successful payload', async () => {
    fetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'Starting' }), { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        success: true,
        data: { status: 'ok' },
      }), { status: 200 }))

    await expect(api('/api/health')).resolves.toEqual({ status: 'ok' })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('does not retry non-idempotent POST requests', async () => {
    fetch.mockResolvedValue(new Response(JSON.stringify({ detail: 'Starting' }), { status: 503 }))

    await expect(api('/api/demo/session', { method: 'POST' })).rejects.toMatchObject({
      message: 'Starting',
      status: 503,
    })
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
