'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'
import Icon from '@/components/Icon'

export default function BookmarkButton({ sheetId }: { sheetId: string }) {
  const [bookmarked, setBookmarked] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session) {
        const res = await fetch(`/api/bookmarks?sheetId=${sheetId}`, {
          headers: { Authorization: `Bearer ${session.access_token}` }
        })
        const data = await res.json()
        setBookmarked(data.bookmarked)
      }
    })
  }, [sheetId])

  const handleBookmark = async () => {
    if (!user || loading) return
    setLoading(true)
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ sheetId }),
    })
    const data = await res.json()
    setBookmarked(data.bookmarked)
    setLoading(false)
  }

  if (!user) return null

  return (
    <button
      onClick={handleBookmark}
      disabled={loading}
      aria-pressed={bookmarked}
      className={`touch-command flex items-center gap-1 px-3 py-1.5 rounded-lg border text-sm transition-colors ${
        bookmarked
          ? 'bg-red-50 border-red-200 text-red-500'
          : 'border-gray-200 text-gray-500 hover:border-red-200 hover:text-red-400'
      } disabled:cursor-default`}
    >
      <Icon name="bookmark" outline={!bookmarked} />
      {bookmarked ? '북마크됨' : '북마크'}
    </button>
  )
}
