'use client'

import { useRef, useState } from 'react'
import Icon from '@/components/Icon'
import { supabase } from '@/lib/supabase'

type Collaborator = { userId: string; user: { nickname: string | null } }

// 자주 쓰지 않는 기능이라 작은 버튼만 두고, 누를 때만 창으로 띄운다
export default function CollaboratorManager({ sheetId, sheetTitle, className }: { sheetId: string; sheetTitle: string; className: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [people, setPeople] = useState<Collaborator[]>([])
  const [link, setLink] = useState('')
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function request(action?: 'create' | 'cancel' | 'revoke', userId?: string) {
    setBusy(true)
    setMessage('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('다시 로그인해 주세요.')
      const headers = { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }
      if (action) {
        const response = await fetch('/api/sheet-invitations', {
          method: 'POST', headers, body: JSON.stringify({ action, sheetId, userId }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        if (action === 'create') {
          setLink(`${window.location.origin}/invite#${data.token}`)
          setExpiresAt(data.expiresAt)
        }
        if (action === 'cancel') setLink('')
      }
      const response = await fetch(`/api/sheet-invitations?sheetId=${encodeURIComponent(sheetId)}`, { headers })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      setPeople(data.collaborators)
      setExpiresAt(data.expiresAt)
      if (!data.expiresAt) setLink('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '초대 상태를 확인할 수 없습니다.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" aria-label="공동 편집자 초대" title="공동 편집자 초대" aria-haspopup="dialog" className={className}
        onClick={() => { setOpen(true); dialogRef.current?.showModal(); if (!busy) void request() }}>
        <Icon name="invite" />
      </button>
      <dialog ref={dialogRef} aria-label="공동 편집자 초대" onClose={() => setOpen(false)}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
        className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white text-left text-gray-900 floating-surface backdrop:bg-black/40">
      {open && (
        <div className="grid gap-2 p-5">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">공동 편집자 초대</h2>
              <p className="truncate text-xs text-gray-600">{sheetTitle || '제목 없음'}</p>
            </div>
            <button type="button" aria-label="닫기" onClick={() => dialogRef.current?.close()}
              className="touch-icon -mr-2 -mt-2 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-50"><Icon name="close" /></button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void request('create')}
              className="rounded-lg bg-gray-900 px-3 py-2 text-xs text-white disabled:opacity-40">
              {expiresAt ? '새 링크 만들기' : '초대 링크 만들기'}
            </button>
            {expiresAt && <button type="button" disabled={busy} onClick={() => void request('cancel')}
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-700 disabled:opacity-40">링크 취소</button>}
          </div>
          {expiresAt && <p className="text-xs text-gray-600">한 번만 쓸 수 있고, {new Date(expiresAt).toLocaleString('ko-KR')}에 만료돼요</p>}
          {link && <div className="flex flex-wrap gap-2">
            <input aria-label="공동 편집 초대 링크" readOnly value={link} onFocus={event => event.currentTarget.select()}
              className="min-w-36 flex-1 rounded-lg border border-gray-300 px-2 py-1 text-xs" />
            <button type="button" className="rounded-lg border border-gray-200 px-2 py-1 text-xs" onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                setMessage('초대 링크를 복사했어요.')
              } catch {
                setMessage('입력칸의 링크를 선택해 복사해 주세요.')
              }
            }}>링크 복사</button>
          </div>}
          {message && <p role="status" className="text-xs text-gray-700">{message}</p>}
          {!people.length && !busy && !message && <p className="text-xs text-gray-500">공동 편집자가 없어요.</p>}
          <ul className="divide-y divide-gray-200">
            {people.map(person => (
              <li key={person.userId} className="flex items-center gap-2 py-2 text-xs">
                <span className="min-w-0 flex-1 break-all text-gray-800">{person.user.nickname || person.userId}</span>
                <span className="shrink-0 text-gray-500">편집 가능</span>
                <button type="button" disabled={busy} onClick={() => void request('revoke', person.userId)}
                  className="shrink-0 rounded-lg border border-red-200 px-2 py-1 text-red-600 disabled:opacity-40">
                  권한 회수
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      </dialog>
    </>
  )
}
