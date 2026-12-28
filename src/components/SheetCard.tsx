'use client'

import { useState, useEffect, useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'
import { getTagPath } from '@/lib/tagLinks'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import Icon from '@/components/Icon'
import SheetEditLink from '@/components/SheetEditLink'

interface SheetCardData {
  id: string
  userId: string
  artistName: string | null
  songTitle: string | null
  songLang: string | null
  updatedAt: string | Date
  user?: { nickname: string | null } | null
  _count?: { likes: number; comments?: number }
  tags?: { tag: { id: string; name: string } }[]
}

interface Props {
  sheet: SheetCardData
}

// 하이드레이션 후에만 true (서버/하이드레이션 중에는 false)
const subscribeNoop = () => () => {}
const getMountedSnapshot = () => true
const getMountedServerSnapshot = () => false

export default function SheetCard({ sheet }: Props) {
  const likeCount = sheet._count?.likes ?? 0
  const commentCount = sheet._count?.comments ?? 0
  const router = useRouter()
  const [bookmarked, setBookmarked] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const mounted = useSyncExternalStore(subscribeNoop, getMountedSnapshot, getMountedServerSnapshot)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session) {
        const res = await fetch(`/api/bookmarks?sheetId=${sheet.id}`, {
          headers: { Authorization: `Bearer ${session.access_token}` }
        })
        const data = await res.json()
        setBookmarked(data.bookmarked)
      }
    })
  }, [sheet.id])

  const handleBookmark = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user) return
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ sheetId: sheet.id }),
    })
    const data = await res.json()
    setBookmarked(data.bookmarked)
  }

  return (
    <div className="bg-white rounded-[21px] border border-gray-100 p-4 flex items-center justify-between hover:border-gray-300 active:bg-gray-50 transition-colors">
      <Link href={`/sheet/${sheet.id}`} className="flex-1 min-w-0">
        {/* 1행: 아티스트명 + 날짜/닉네임 */}
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-gray-600 truncate">{sheet.artistName || ''}</p>
          <div className="flex items-center gap-1.5 shrink-0">
            <p className="text-xs text-gray-600">
              {mounted ? new Date(sheet.updatedAt).toLocaleDateString('ko-KR') : ''}
            </p>
            {sheet.user?.nickname && (
              <p className="text-xs text-gray-600">by {sheet.user.nickname}</p>
            )}
          </div>
        </div>
        {/* 2행: 곡목 + 언어뱃지 */}
        <div className="flex items-center gap-2">
          <p className="font-medium text-gray-800">{sheet.songTitle || '제목 없음'}</p>
          {sheet.songLang && (
            <span className={`text-xs px-1.5 py-0.5 rounded-[4px] border font-medium shrink-0 ${
              sheet.songLang === 'ko'
                ? 'border-blue-200 text-blue-400'
                : 'border-red-200 text-red-400'
            }`}>
              {sheet.songLang === 'ko' ? '한국 곡' : '일본 곡'}
            </span>
          )}
        </div>
        {/* 3행: 좋아요 + 댓글 수(답글 포함) + 태그 */}
        {(likeCount > 0 || commentCount > 0 || (sheet.tags?.length ?? 0) > 0) && (
          <div className="flex flex-wrap items-center gap-1 mt-1">
            {likeCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-red-400 mr-0.5" aria-label={`좋아요 ${likeCount}개`}><Icon name="heart" />{likeCount}</span>
            )}
            {commentCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-gray-500 mr-0.5" aria-label={`댓글 ${commentCount}개`}><Icon name="comment" />{commentCount}</span>
            )}
            {sheet.tags?.map(t => (
              <button
                key={t.tag.id}
                onClick={e => { e.preventDefault(); e.stopPropagation(); router.push(getTagPath(t.tag)) }}
                className="touch-command text-xs px-1.5 py-0.5 rounded-full bg-gray-50 text-gray-600 border border-gray-100 hover:border-gray-300 hover:text-gray-700 transition-colors"
              >
                #{t.tag.name}
              </button>
            ))}
          </div>
        )}
      </Link>
      <div className="flex items-center gap-2 ml-3 shrink-0">
        {/* 좁은 화면에서는 세로로 쌓아 제목 자리를 지킨다 */}
        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 sm:gap-2">
          <SheetEditLink sheetId={sheet.id} ownerId={sheet.userId} iconOnly />
          {user && (
            <button
              onClick={handleBookmark}
              aria-pressed={bookmarked}
              aria-label={bookmarked ? undefined : '북마크'}
              className={`touch-icon inline-flex items-center justify-center gap-1 [@media(pointer:fine)]:min-h-[22px] [@media(pointer:fine)]:min-w-[34px] text-xs px-2 py-1 rounded-[4px] border transition-colors ${
                bookmarked
                  ? 'bg-red-50 border-red-200 text-red-500'
                  : 'border-gray-200 text-gray-500 hover:border-red-200 hover:text-red-400'
              }`}>
              <Icon name="bookmark" outline={!bookmarked} />
              {bookmarked && '저장됨'}
            </button>
          )}
        </div>
        <span className="text-gray-400 text-sm"><Icon name="caretRight" /></span>
      </div>
    </div>
  )
}
