'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { useNotifications, type NotificationItem, type NotificationList } from '@/lib/useNotifications'
import Icon from '@/components/Icon'

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function NotificationBell() {
  const { loggedIn, data, load, markRead } = useNotifications()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [panelTop, setPanelTop] = useState(0)
  // 읽음 처리 뒤에도 패널을 닫기 전까지는 강조를 유지한다
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(new Set())
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  // 열면서 시작한 새로고침을 구분한다. 0이면 기다리는 요청 없음
  const pendingRef = useRef(0)
  const openCountRef = useRef(0)

  const readAndHighlight = (list: NotificationList) => {
    setHighlighted(new Set(list.items.filter(item => item.unread).map(item => item.id)))
    markRead(list)
  }

  const close = () => {
    // 새로고침 전에 닫았다면 그때까지 보인 목록만 읽음 처리한다
    if (pendingRef.current && data) markRead(data)
    pendingRef.current = 0
    setOpen(false)
    setHighlighted(new Set())
  }

  const openPanel = async () => {
    const ticket = ++openCountRef.current
    pendingRef.current = ticket
    // 모바일에서는 화면에 고정하므로 종 버튼 바로 아래 위치를 계산해 둔다
    setPanelTop((buttonRef.current?.getBoundingClientRect().bottom ?? 0) + 8)
    setOpen(true)
    setLoading(true)
    setFailed(false)
    const fresh = await load()
    if (pendingRef.current !== ticket) return
    pendingRef.current = 0
    setLoading(false)
    setFailed(!fresh)
    const shown = fresh ?? data
    if (shown) readAndHighlight(shown)
  }

  // 바깥 누르기, Esc 로 닫기. close 가 최신 상태를 보도록 매번 다시 건다
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      close()
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  })

  if (!loggedIn) return null

  const unreadCount = data?.unreadCount ?? 0
  const items = data?.items ?? []

  const choose = () => {
    close()
    // 이미 열린 페이지로 이동하면 댓글 영역이 다시 마운트되지 않아 직접 알린다
    window.dispatchEvent(new Event('comments:refresh'))
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : openPanel())}
        aria-label={unreadCount > 0 ? `알림, 안 읽음 ${unreadCount}개` : '알림'}
        aria-expanded={open}
        className="relative w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-base text-gray-600 hover:border-gray-400 active:bg-gray-100 transition-colors"
      >
        <Icon name="bell" filled={open} />
        {unreadCount > 0 && (
          <span aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[11px] font-bold leading-none">
            {unreadCount >= 10 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="알림"
          style={{ '--panel-top': `${panelTop}px` } as CSSProperties}
          className="fixed inset-x-3 top-[var(--panel-top)] z-[60] max-h-[calc(100dvh-var(--panel-top)-12px)] overflow-y-auto overscroll-contain rounded-xl bg-white text-left floating-surface sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 sm:max-h-[70vh]"
        >
          {items.length === 0 ? (
            <p className="p-4 text-sm text-center text-gray-600 break-keep">
              {loading
                ? '불러오는 중…'
                : failed || !data
                  ? '알림을 불러오지 못했어요. 잠시 후 다시 열어주세요.'
                  : '아직 알림이 없어요. 새 댓글과 답글이 여기에 표시돼요.'}
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {items.map(item => (
                <li key={item.id}>
                  <NotificationRow item={item} isNew={item.unread || highlighted.has(item.id)} onChoose={choose} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function NotificationRow({ item, isNew, onChoose }: { item: NotificationItem; isNew: boolean; onChoose: () => void }) {
  const song = [item.artistName, item.songTitle || '제목 없음'].filter(Boolean).join(' - ')
  return (
    <Link
      href={`/sheet/${item.sheetId}#comments`}
      onClick={onChoose}
      className={`block px-4 py-3 ${isNew ? 'bg-red-50' : 'hover:bg-gray-50'}`}
    >
      {isNew && <span className="block text-xs font-bold text-red-700 mb-0.5">새 알림</span>}
      <p className="text-sm font-medium text-gray-800 break-words">
        {item.nickname || '익명'} 님이 {item.kind === 'reply' ? '내 댓글에 답글을' : '댓글을'} 남겼어요
      </p>
      <p className="text-sm text-gray-700 mt-1 line-clamp-2 break-words">{item.content}</p>
      <p className="text-xs text-gray-500 mt-1 break-words">
        {song}
        <span className="block">{formatDate(item.createdAt)}</span>
      </p>
    </Link>
  )
}
