'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { clearInvite, rememberInvite } from '@/lib/inviteReturn'

type Invitation = { sheets: { id: string; artistName: string | null; songTitle: string | null }[]; nickname: string | null }

async function request(action: 'inspect' | 'accept', token: string, accessToken: string) {
  const response = await fetch('/api/sheet-invitations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ action, token }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}

export default function InvitePage() {
  const router = useRouter()
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [needsLogin, setNeedsLogin] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const token = window.location.hash.slice(1)
        if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('초대 링크를 확인해 주세요.')
        const { data: { session } } = await supabase.auth.getSession()
        if (!active) return
        if (!session) {
          rememberInvite(token)
          setNeedsLogin(true)
          return
        }
        // 로그인한 채로 왔으면 기억해 둔 초대는 역할을 다했다. 남겨 두면 취소된 초대로도 로그인할 때마다 돌아온다
        clearInvite()
        const result = await request('inspect', token, session.access_token)
        if (active) setInvitation(result)
      } catch (failure) {
        if (active) setError(failure instanceof Error ? failure.message : '초대를 확인하지 못했어요.')
      }
    }
    void load()
    return () => { active = false }
  }, [])

  async function accept() {
    setBusy(true)
    setError('')
    try {
      const token = window.location.hash.slice(1)
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        rememberInvite(token)
        setNeedsLogin(true)
        setInvitation(null)
        return
      }
      const { sheetIds } = await request('accept', token, session.access_token)
      router.replace(sheetIds.length === 1 ? `/editor?id=${encodeURIComponent(sheetIds[0])}` : '/my')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '초대를 수락하지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto grid max-w-md gap-3 px-4 py-12">
      <h1 className="text-xl font-bold text-gray-900">공동 편집 초대</h1>
      {invitation && <>
        {invitation.sheets.length > 1 && <p className="font-medium text-gray-900">{invitation.sheets.length}곡</p>}
        <ul className={invitation.sheets.length > 1 ? 'max-h-[50dvh] divide-y divide-gray-200 overflow-y-auto rounded-xl border border-gray-200 bg-white px-4' : ''}>
          {invitation.sheets.map(sheet => (
            <li key={sheet.id} className={`min-w-0 break-words ${invitation.sheets.length > 1 ? 'py-2' : ''}`}>
              {sheet.artistName && <p className="text-sm text-gray-600">{sheet.artistName}</p>}
              <p className={`font-medium text-gray-900 ${invitation.sheets.length > 1 ? '' : 'text-lg'}`}>{sheet.songTitle || '제목 없음'}</p>
            </li>
          ))}
        </ul>
        <p className="text-sm text-gray-600">{invitation.nickname || '콜표 소유자'}님의 초대</p>
        <button type="button" disabled={busy} onClick={() => void accept()}
          className="justify-self-start rounded-lg bg-gray-900 px-4 py-2 text-sm text-white disabled:opacity-40">
          {busy ? '수락 중…' : invitation.sheets.length > 1 ? '모두 수락하기' : '수락하고 편집하기'}
        </button>
      </>}
      {needsLogin && <Link href="/login" className="justify-self-start rounded-lg bg-gray-900 px-4 py-2 text-sm text-white">로그인해서 계속</Link>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!invitation && !needsLogin && !error && <p role="status" className="text-sm text-gray-600">초대를 확인하는 중…</p>}
    </main>
  )
}
