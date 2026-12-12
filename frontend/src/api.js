export const API = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
const retryableStatuses = new Set([502, 503, 504])

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

async function fetchWithColdStartRetry(url, options, method) {
  const canRetry = method === 'GET' || method === 'HEAD'
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, options)
      if (!canRetry || !retryableStatuses.has(response.status) || attempt >= 2) {
        return response
      }
    } catch (reason) {
      if (!canRetry || attempt >= 2 || options.signal?.aborted || reason.name === 'AbortError') {
        if (canRetry && reason.name !== 'AbortError') {
          const error = new Error('The API could not be reached. Please retry in a moment.')
          error.cause = reason
          throw error
        }
        throw reason
      }
    }
    await wait(500 * (attempt + 1))
  }
}

export async function api(path, options = {}) {
  const token = localStorage.getItem('bizgrowth_token')
  const method = (options.method || 'GET').toUpperCase()
  const headers = { ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  if (!(options.body instanceof FormData) && options.body) headers['Content-Type'] = 'application/json'
  const res = await fetchWithColdStartRetry(`${API}${path}`, { ...options, headers }, method)
  let payload
  try { payload = await res.json() } catch { payload = null }
  if (!res.ok) {
    const detail = payload?.detail
    const message = typeof detail === 'object' ? (detail.message || payload?.message) : detail
    const error = new Error(
      message || (retryableStatuses.has(res.status)
        ? 'The backend is starting or temporarily unavailable. Please retry shortly.'
        : 'The request failed')
    )
    error.status = res.status
    error.code = typeof detail === 'object' ? detail.error_code : payload?.error_code
    throw error
  }
  return payload?.success ? payload.data : payload
}

export function uploadWithProgress(path, formData, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    const cleanup = () => signal?.removeEventListener('abort', abort)
    const fail = error => {
      cleanup()
      reject(error)
    }
    const abort = () => request.abort()
    if (signal?.aborted) {
      fail(new DOMException('Upload was cancelled.', 'AbortError'))
      return
    }
    request.open('POST', `${API}${path}`)
    const token = localStorage.getItem('bizgrowth_token')
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`)
    request.upload.addEventListener('progress', event => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    })
    request.addEventListener('load', () => {
      let payload
      try { payload = JSON.parse(request.responseText) } catch { fail(new Error('The server returned an invalid response.')); return }
      if (request.status < 200 || request.status >= 300) {
        const detail = payload?.detail
        const error = new Error(typeof detail === 'object' ? detail.message : (detail || 'Upload failed'))
        error.status = request.status
        fail(error)
        return
      }
      cleanup()
      resolve(payload?.success ? payload.data : payload)
    })
    request.addEventListener('error', () => fail(new Error('Network error while uploading. Please retry.')))
    request.addEventListener('abort', () => fail(new DOMException('Upload was cancelled.', 'AbortError')))
    signal?.addEventListener('abort', abort, { once: true })
    request.send(formData)
  })
}

export function downloadUrl(path) {
  const token = localStorage.getItem('bizgrowth_token')
  return `${API}${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token || '')}`
}
