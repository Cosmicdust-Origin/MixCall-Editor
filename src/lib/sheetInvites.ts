import { supabase } from '@/lib/supabase'

// 로그인한 사용자로 초대 API를 부른다. 실패하면 화면에 보여줄 문구를 담아 던진다
export async function requestInvites(body?: Record<string, unknown>, sheetId?: string) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('다시 로그인해 주세요.')
  const headers = { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }
  const response = body
    ? await fetch('/api/sheet-invitations', { method: 'POST', headers, body: JSON.stringify(body) })
    : await fetch(`/api/sheet-invitations?sheetId=${encodeURIComponent(sheetId ?? '')}`, { headers })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}

export const inviteUrl = (token: string) => `${window.location.origin}/invite#${token}`
