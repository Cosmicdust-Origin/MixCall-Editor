'use client'

import { useRef, useState } from 'react'
import Icon from '@/components/Icon'
import InviteLinkField from '@/components/InviteLinkField'
import { MAX_INVITE_SHEETS } from '@/lib/inviteLimits'
import { inviteUrl, requestInvites } from '@/lib/sheetInvites'

// 마이페이지에서 고른 콜표를 링크 하나로 초대하는 아래쪽 막대
export default function BulkInviteBar({ selected, selectAllLabel, onSelectAll, onExit }: {
  selected: { id: string; songTitle: string | null }[]
  selectAllLabel: string
  onSelectAll?: () => void
  onExit: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [invite, setInvite] = useState<{ link: string; expiresAt: string; ids: string[]; titles: string[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const tooMany = selected.length > MAX_INVITE_SHEETS

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '초대 링크를 처리하지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  const create = () => run(async () => {
    const ids = selected.map(sheet => sheet.id)
    const data = await requestInvites({ action: 'create', sheetIds: ids })
    setInvite({ link: inviteUrl(data.token), expiresAt: data.expiresAt, ids, titles: selected.map(sheet => sheet.songTitle || '제목 없음') })
    dialogRef.current?.showModal()
  })

  const cancel = () => run(async () => {
    await requestInvites({ action: 'cancel', sheetIds: invite?.ids })
    dialogRef.current?.close()
  })

  return (
    <>
      <div role="region" aria-label="여러 곡 초대" className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-160 flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p role="status" className="text-sm font-medium text-gray-900 whitespace-nowrap">{selected.length}곡 선택</p>
            {onSelectAll && (
              <button type="button" onClick={onSelectAll}
                className="touch-command rounded-lg px-2 py-1.5 text-xs text-gray-700 underline underline-offset-2">{selectAllLabel}</button>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={onExit}
              className="touch-command rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-700">취소</button>
            <button type="button" disabled={busy || !selected.length || tooMany} onClick={() => void create()}
              className="touch-command rounded-lg bg-gray-900 px-3 py-1.5 text-xs text-white disabled:opacity-40">초대 링크 만들기</button>
          </div>
          {(tooMany || error) && (
            <p role="alert" className="w-full text-xs text-red-700">{tooMany ? `한 번에 ${MAX_INVITE_SHEETS}곡까지 초대할 수 있어요.` : error}</p>
          )}
        </div>
      </div>
      <dialog ref={dialogRef} aria-label="여러 곡 초대 링크" onClose={() => setInvite(null)}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
        className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white text-left text-gray-900 floating-surface backdrop:bg-black/40">
        {invite && (
          <div className="grid gap-2 p-5">
            <div className="flex items-start gap-2">
              <h2 className="min-w-0 flex-1 font-bold">{invite.titles.length}곡 공동 편집 초대</h2>
              <button type="button" aria-label="닫기" onClick={() => dialogRef.current?.close()}
                className="touch-icon -mr-2 -mt-2 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-50"><Icon name="close" /></button>
            </div>
            <ul className="max-h-40 list-disc overflow-y-auto pl-5 text-xs text-gray-700">
              {invite.titles.map((title, index) => <li key={invite.ids[index]} className="break-words">{title}</li>)}
            </ul>
            <InviteLinkField link={invite.link} onMessage={setMessage} />
            <p className="text-xs text-gray-600">한 명이 한 번만 쓸 수 있고, {new Date(invite.expiresAt).toLocaleString('ko-KR')}에 만료돼요. 이 곡들의 예전 초대 링크는 더 쓸 수 없어요.</p>
            {(message || error) && <p role="status" className="text-xs text-gray-700">{message || error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => void cancel()}
                className="touch-command rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-700 disabled:opacity-40">링크 취소</button>
              <button type="button" onClick={onExit}
                className="touch-command rounded-lg bg-gray-900 px-3 py-1.5 text-xs text-white">완료</button>
            </div>
          </div>
        )}
      </dialog>
    </>
  )
}
