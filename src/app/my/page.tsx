'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import NotificationBell from '@/components/NotificationBell'
import type { User } from '@supabase/supabase-js'
import Icon from '@/components/Icon'
import { matchesSearch } from '@/lib/sheetSearch'

interface TagItem {
  tag: { name: string }
}

interface MySheet {
  id: string
  isPublic: boolean
  artistName: string | null
  songTitle: string | null
  updatedAt: string
  tags: TagItem[]
}

interface MyBookmark {
  id: string
  sheetId: string
  sheet: {
    artistName: string | null
    songTitle: string | null
    updatedAt: string
    user: { nickname: string | null } | null
    _count: { likes: number }
    tags: TagItem[]
  }
}

type Tab = 'my' | 'bookmarks'

const matchesQuery = (sheet: { artistName: string | null; songTitle: string | null; tags: TagItem[] }, query: string) =>
  matchesSearch({ ...sheet, tags: sheet.tags.map(t => t.tag.name) }, query, 'all')

function TagNames({ tags }: { tags: TagItem[] }) {
  if (tags.length === 0) return null
  return <p className="text-xs text-gray-400 mt-0.5 break-words">{tags.map(t => `#${t.tag.name}`).join(' ')}</p>
}

export default function MyPage() {
  const router = useRouter()
  const [sheets, setSheets] = useState<MySheet[]>([])
  const [bookmarks, setBookmarks] = useState<MyBookmark[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const [tab, setTab] = useState<Tab>('my')
  const [query, setQuery] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) { router.push('/login'); return }
      setUser(session.user)
      const token = session.access_token

      const [sheetsRes, bookmarksRes] = await Promise.all([
        fetch('/api/sheets', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/bookmarks', { headers: { Authorization: `Bearer ${token}` } }),
      ])
      const [sheetsData, bookmarksData] = await Promise.all([
        sheetsRes.json(),
        bookmarksRes.json(),
      ])
      setSheets(sheetsData)
      setBookmarks(bookmarksData)
      // 편집하고 뒤로 돌아왔을 때 찾던 상태를 되살린다
      const params = new URLSearchParams(window.location.search)
      setQuery(params.get('q') ?? '')
      if (params.get('tab') === 'bookmarks') setTab('bookmarks')
      setLoading(false)
    })
  }, [router])

  // 찾던 상태를 주소에 남긴다 (화면 이동 없이)
  const changeView = (nextTab: Tab, nextQuery: string) => {
    setTab(nextTab)
    setQuery(nextQuery)
    const params = new URLSearchParams()
    if (nextTab === 'bookmarks') params.set('tab', nextTab)
    if (nextQuery.trim()) params.set('q', nextQuery.trim())
    const qs = params.toString()
    window.history.replaceState(null, '', qs ? `/my?${qs}` : '/my')
  }

  const searching = query.trim().length > 0
  const visibleSheets = sheets.filter(sheet => matchesQuery(sheet, query))
  const visibleBookmarks = bookmarks.filter(bookmark => matchesQuery(bookmark.sheet, query))
  const showSearch = !loading && (tab === 'my' ? sheets.length > 0 : bookmarks.length > 0)

  const handleDelete = async (id: string) => {
    if (!confirm('삭제할까요?')) return
    const { data: { session } } = await supabase.auth.getSession()
    await fetch(`/api/sheets/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session?.access_token}` }
    })
    setSheets(p => p.filter(s => s.id !== id))
  }

  const handleRemoveBookmark = async (sheetId: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    await fetch('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ sheetId }),
    })
    setBookmarks(p => p.filter(b => b.sheetId !== sheetId))
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 shadow-sm px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex shrink-0 items-center gap-2 sm:gap-3 whitespace-nowrap">
          <Link href="/" className="inline-flex items-center gap-1 text-red-500 font-black text-lg"><Icon name="megaphone" />믹스콜 에디터</Link>
          <span className="max-[359px]:hidden text-gray-300">|</span>
          <span className="max-[359px]:hidden text-sm text-gray-500">내 페이지</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <NotificationBell />
          <span className="hidden sm:block min-w-0 truncate text-xs text-gray-500">{user?.email}</span>
          <button onClick={handleLogout}
            className="shrink-0 whitespace-nowrap text-xs px-3 py-1.5 rounded border border-gray-200 text-gray-500 hover:text-gray-700">
            로그아웃</button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {/* 탭 */}
        <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => changeView('my', query)}
            className={`flex-1 text-sm py-1.5 rounded-md transition-colors ${tab === 'my' ? 'bg-white text-gray-800 font-medium shadow-sm' : 'text-gray-500'}`}>
            내 콜표 {sheets.length > 0 && `(${visibleSheets.length})`}
          </button>
          <button
            onClick={() => changeView('bookmarks', query)}
            className={`flex-1 inline-flex items-center justify-center gap-1 text-sm py-1.5 rounded-md transition-colors ${tab === 'bookmarks' ? 'bg-white text-gray-800 font-medium shadow-sm' : 'text-gray-500'}`}>
            <Icon name="bookmark" />
            <span>북마크 {bookmarks.length > 0 && `(${visibleBookmarks.length})`}</span>
          </button>
        </div>

        {/* 검색 + 새 콜표 버튼 */}
        {(showSearch || tab === 'my') && (
          <div className="flex items-center justify-end gap-2 mb-3">
            {showSearch && (
              <div className="flex-1 min-w-0 flex items-center bg-white border border-gray-200 rounded-lg shadow-sm focus-within:border-gray-400">
                <input
                  value={query}
                  onChange={e => changeView(tab, e.target.value)}
                  aria-label="곡명, 아티스트, 태그로 검색"
                  placeholder="곡명, 아티스트, 태그 검색"
                  className="flex-1 min-w-0 text-sm text-gray-800 px-3 py-2 outline-none bg-transparent placeholder:text-gray-400"
                />
                {query && (
                  <button type="button" aria-label="검색어 지우기" onClick={() => changeView(tab, '')}
                    className="shrink-0 px-3 py-2 text-sm text-gray-400 hover:text-gray-600"><Icon name="close" /></button>
                )}
              </div>
            )}
            {tab === 'my' && <button onClick={() => router.push('/editor')}
              className="shrink-0 text-sm px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors">
              + 새 콜표</button>}
          </div>
        )}

        {loading ? (
          <div className="text-center text-gray-400 py-20">불러오는 중…</div>
        ) : searching && showSearch && (tab === 'my' ? visibleSheets : visibleBookmarks).length === 0 ? (
          <div className="text-center text-gray-400 py-20">검색 결과가 없어요</div>
        ) : tab === 'my' ? (
          sheets.length === 0 ? (
            <div className="text-center text-gray-400 py-20">
              <p className="text-4xl mb-3"><Icon name="note" /></p>
              <p>아직 저장된 콜표가 없어요</p>
              <button onClick={() => router.push('/editor')}
                className="mt-4 text-sm px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors">
                첫 콜표 만들기</button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {visibleSheets.map(sheet => (
                <div key={sheet.id}
                  className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center justify-between">
                  {/* 비공개 콜표는 공개 화면이 없어서 에디터로 연다 */}
                  <Link href={sheet.isPublic ? `/sheet/${sheet.id}` : `/editor?id=${sheet.id}`} className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${sheet.isPublic ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                        {sheet.isPublic ? <><Icon name="globe" />공개</> : <><Icon name="lock" />비공개</>}
                      </span>
                    </div>
                    {sheet.artistName && <p className="text-xs text-gray-400 mt-1 truncate">{sheet.artistName}</p>}
                    <p className={`font-medium text-gray-800 truncate ${sheet.artistName ? '' : 'mt-1'}`}>
                      {sheet.songTitle || '제목 없음'}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(sheet.updatedAt).toLocaleDateString('ko-KR')}
                    </p>
                    <TagNames tags={sheet.tags} />
                  </Link>
                  <div className="flex gap-2 ml-3 shrink-0">
                    <button onClick={() => router.push(`/editor?id=${sheet.id}`)}
                      className="text-xs px-3 py-1.5 rounded border border-gray-200 text-gray-500 hover:text-gray-700">
                      편집</button>
                    <button onClick={() => handleDelete(sheet.id)}
                      className="text-xs px-3 py-1.5 rounded border border-red-100 text-red-400 hover:text-red-600">
                      삭제</button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          bookmarks.length === 0 ? (
            <div className="text-center text-gray-400 py-20">
              <p className="text-4xl mb-3"><Icon name="bookmark" /></p>
              <p>북마크한 콜표가 없어요</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {visibleBookmarks.map(bookmark => (
                <div key={bookmark.id}
                  className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center justify-between">
                  <Link href={`/sheet/${bookmark.sheetId}`} className="flex-1 min-w-0">
                    {bookmark.sheet.artistName && (
                      <p className="text-xs text-gray-400">{bookmark.sheet.artistName}</p>
                    )}
                    <p className="font-medium text-gray-800 truncate">
                      {bookmark.sheet.songTitle || '제목 없음'}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-xs text-gray-300">
                        {new Date(bookmark.sheet.updatedAt).toLocaleDateString('ko-KR')}
                      </p>
                      {bookmark.sheet.user?.nickname && (
                        <p className="text-xs text-gray-400">by {bookmark.sheet.user.nickname}</p>
                      )}
                      {bookmark.sheet._count.likes > 0 && (
                        <p className="flex items-center gap-1 text-xs text-red-400"><Icon name="heart" />{bookmark.sheet._count.likes}</p>
                      )}
                    </div>
                    <TagNames tags={bookmark.sheet.tags} />
                  </Link>
                  <button
                    onClick={() => handleRemoveBookmark(bookmark.sheetId)}
                    className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded border border-gray-200 text-gray-400 hover:text-red-400 ml-3 shrink-0">
                    <Icon name="bookmark" />해제</button>
                </div>
              ))}
            </div>
          )
        )}
      </main>
    </div>
  )
}