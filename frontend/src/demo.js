import { api } from './api'

export async function startDemoSession() {
  await api('/api/health')
  const session = await api('/api/demo/session', { method: 'POST' })
  localStorage.setItem('bizgrowth_token', session.token)
  localStorage.setItem('bizgrowth_user', JSON.stringify(session.user))
  localStorage.setItem('bizgrowth_demo_expires_at', session.expires_at)
  return session
}
