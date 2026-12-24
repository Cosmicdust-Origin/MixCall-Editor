import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'

export interface NotificationItem {
  id: string
  kind: 'comment' | 'reply'
  sheetId: string
  artistName: string | null
  songTitle: string | null
  nickname: string | null
  content: string
  createdAt: string
  unread: boolean
}

export interface NotificationList {
  unreadCount: number
  items: NotificationItem[]
}

const VISIBILITY_INTERVAL_MS = 30_000

export function useNotifications() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [data, setData] = useState<NotificationList | null>(null)
  const aliveRef = useRef(false)
  // 늦게 도착한 이전 응답을 버리기 위한 순번
  const seqRef = useRef(0)
  const lastFetchRef = useRef(0)

  // 실패하면 null을 돌려주고 이전 상태는 그대로 둔다
  const load = useCallback(async (): Promise<NotificationList | null> => {
    const seq = ++seqRef.current
    lastFetchRef.current = Date.now()
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!aliveRef.current) return null
      setLoggedIn(Boolean(session))
      if (!session) return null

      const res = await fetch('/api/notifications', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      if (!res.ok) return null
      const list: NotificationList = await res.json()
      if (!aliveRef.current || seq !== seqRef.current || !Array.isArray(list.items)) return null
      setData(list)
      return list
    } catch {
      return null
    }
  }, [])

  useEffect(() => {
    aliveRef.current = true
    const firstLoad = setTimeout(load, 0)

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastFetchRef.current < VISIBILITY_INTERVAL_MS) return
      load()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      aliveRef.current = false
      clearTimeout(firstLoad)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [load])

  // 화면에 보인 가장 최신 알림 시각까지만 읽음 처리한다 (그 사이에 온 댓글은 안 읽음으로 남음)
  const markRead = useCallback(async (shown: NotificationList) => {
    const newest = shown.items[0]
    if (!newest || shown.unreadCount === 0) return
    const seq = ++seqRef.current
    setData({ unreadCount: 0, items: shown.items.map(item => ({ ...item, unread: false })) })

    let ok = false
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        const res = await fetch('/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ seenAt: newest.createdAt }),
        })
        ok = res.ok
      }
    } catch {
      // 아래에서 배지를 되돌린다
    }
    if (!ok && aliveRef.current && seq === seqRef.current) setData(shown)
  }, [])

  return { loggedIn, data, load, markRead }
}
