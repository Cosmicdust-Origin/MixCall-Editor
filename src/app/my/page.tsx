'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import NotificationBell from '@/components/NotificationBell'
import type { User } from '@supabase/supabase-js'
import Icon from '@/components/Icon'
import { matchesSearch } from '@/lib/sheetSearch'
import BulkInviteBar from '@/components/BulkInviteBar'
import CollaboratorManager from '@/components/editor/CollaboratorManager'

interface TagItem {
  tag: { name: string }
}

interface MySheet {
  id: string
  userId: string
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

interface View {
  tab: Tab
  query: string
  tag: string // 눌러서 고른 태그. 이름이 정확히 같은 것만 보여준다
}

const matchesView = (
  sheet: { artistName: string | null; songTitle: string | null; tags: TagItem[] },
  { query, tag }: View,
) => {
  const tags = sheet.tags.map(t => t.tag.name)
  return (!tag || tags.some(name => name.toLowerCase() === tag.toLowerCase()))
    && matchesSearch({ ...sheet, tags }, query, 'all')
}

function TagButtons({ tags, onSelect }: { tags: TagItem[]; onSelect?: (name: string) => void }) {
  if (tags.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {tags.map(({ tag }) => !onSelect ? (
        <span key={tag.name} className="touch-command inline-flex max-w-full items-center break-words text-xs px-1.5 py-0.5 rounded-full bg-gray-50 text-gray-600 border border-gray-100">#{tag.name}</span>
      ) : (
        <button key={tag.name} type="button" onClick={() => onSelect(tag.name)}
          className="touch-command max-w-full break-words text-left text-xs px-1.5 py-0.5 rounded-full bg-gray-50 text-gray-600 border border-gray-100 hover:border-gray-300 hover:text-gray-700 transition-colors">
          #{tag.name}
        </button>
      ))}
    </div>
  )
}

export default function MyPage() {
  const router = useRouter()
  const [sheets, setSheets] = useState<MySheet[]>([])
  const [bookmarks, setBookmarks] = useState<MyBookmark[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const [view, setView] = useState<View>({ tab: 'my', query: '', tag: '' })
  const { tab, query, tag } = view
  // 여러 곡을 함께 초대하려고 고르는 중이면 고른 콜표 ID. 평소에는 null
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null)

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
      setSheets(Array.isArray(sheetsData) ? sheetsData : [])
      setBookmarks(Array.isArray(bookmarksData) ? bookmarksData : [])
      // 편집하고 뒤로 돌아왔을 때 찾던 상태를 되살린다
      const params = new URLSearchParams(window.location.search)
      setView({
        tab: params.get('tab') === 'bookmarks' ? 'bookmarks' : 'my',
        query: params.get('q') ?? '',
        tag: params.get('tag') ?? '',
      })
      setLoading(false)
    })
  }, [router])


  // 찾던 상태를 주소에 남긴다 (화면 이동 없이)
  const changeView = (changes: Partial<View>) => {
    const next = { ...view, ...changes }
    setView(next)
    if (next.tab !== 'my') setPicked(null)
    const params = new URLSearchParams()
    if (next.tab === 'bookmarks') params.set('tab', next.tab)
    if (next.query.trim()) params.set('q', next.query.trim())
    if (next.tag) params.set('tag', next.tag)
    const qs = params.toString()
    window.history.replaceState(null, '', qs ? `/my?${qs}` : '/my')
  }

  // 목록이 짧아지므로 맨 위로 올려 결과를 처음부터 보여준다
  const selectTag = (name: string) => {
    changeView({ tag: name })
    window.scrollTo({ top: 0 })
  }

  const searching = query.trim().length > 0 || tag !== ''
  const visibleSheets = sheets.filter(sheet => matchesView(sheet, view))
  const visibleBookmarks = bookmarks.filter(bookmark => matchesView(bookmark.sheet, view))
  const showSearch = !loading && (tab === 'my' ? sheets.length > 0 : bookmarks.length > 0)

  const ownSheets = sheets.filter(sheet => sheet.userId === user?.id)
  const pickable = visibleSheets.filter(sheet => sheet.userId === user?.id)
  const allPicked = pickable.length > 0 && pickable.every(sheet => picked?.has(sheet.id))

  const setPickedSheets = (ids: string[], on: boolean) => setPicked(current => {
    const next = new Set(current)
    ids.forEach(id => on ? next.add(id) : next.delete(id))
    return next
  })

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
      <header className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="max-w-160 mx-auto flex items-center justify-between gap-2">
        <div className="flex shrink-0 items-center gap-2 sm:gap-3 whitespace-nowrap">
          <Link href="/" className="inline-flex items-center gap-1 text-red-500 font-black text-lg"><Icon name="megaphone" />믹스콜 에디터</Link>
          <span className="max-[359px]:hidden text-gray-300">|</span>
          <span className="max-[359px]:hidden text-sm text-gray-500">내 페이지</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <NotificationBell />
          <span className="hidden sm:block min-w-0 truncate text-xs text-gray-500">{user?.email}</span>
          <button onClick={handleLogout}
            className="shrink-0 whitespace-nowrap text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-700">
            로그아웃</button>
        </div>
        </div>
      </header>

      <main className={`max-w-2xl mx-auto px-4 pt-6 ${picked ? 'pb-32' : 'pb-6'}`}>
        {/* 탭 */}
        <div className="flex gap-1 mb-4 bg-gray-100 rounded-[10px] p-1">
          <button
            onClick={() => changeView({ tab: 'my' })}
            className={`flex-1 text-sm py-1.5 rounded-md transition-colors ${tab === 'my' ? 'bg-white text-gray-800 font-medium' : 'text-gray-500'}`}>
            내 콜표 {sheets.length > 0 && `(${visibleSheets.length})`}
          </button>
          <button
            onClick={() => changeView({ tab: 'bookmarks' })}
            className={`flex-1 inline-flex items-center justify-center gap-1 text-sm py-1.5 rounded-md transition-colors ${tab === 'bookmarks' ? 'bg-white text-gray-800 font-medium' : 'text-gray-500'}`}>
            <Icon name="bookmark" />
            <span>북마크 {bookmarks.length > 0 && `(${visibleBookmarks.length})`}</span>
          </button>
        </div>

        {/* 검색 + 새 콜표 버튼 */}
        {(showSearch || tab === 'my') && (
          <div className="flex items-center justify-end gap-2 mb-3">
            {showSearch && (
              <div className="field-focus flex-1 min-w-0 flex items-center bg-white border border-gray-300 rounded-lg focus-within:border-gray-500">
                <input
                  value={query}
                  onChange={e => changeView({ query: e.target.value })}
                  aria-label="곡명, 아티스트, 태그로 검색"
                  placeholder="곡명, 아티스트, 태그 검색"
                  className="flex-1 min-w-0 text-sm text-gray-800 px-3 py-2 outline-none bg-transparent placeholder:text-gray-400"
                />
                {query && (
                  <button type="button" aria-label="검색어 지우기" onClick={() => changeView({ query: '' })}
                    className="shrink-0 px-3 py-2 text-sm text-gray-400 hover:text-gray-600"><Icon name="close" /></button>
                )}
              </div>
            )}
            {tab === 'my' && <button onClick={() => router.push('/editor')}
              className="shrink-0 text-sm px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors">
              + 새 콜표</button>}
          </div>
        )}

        {/* 눌러서 고른 태그 */}
        {showSearch && tag && (
          <div className="flex mb-3">
            <button type="button" aria-label={`${tag} 태그 선택 해제`} onClick={() => changeView({ tag: '' })}
              className="inline-flex max-w-full items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-gray-800 text-white hover:bg-gray-700 transition-colors">
              <span className="min-w-0 truncate">#{tag}</span>
              <Icon name="close" />
            </button>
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
              {visibleSheets.map(sheet => {
                const isOwner = sheet.userId === user?.id
                const info = <>
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${sheet.isPublic ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                      {sheet.isPublic ? <><Icon name="globe" />공개</> : <><Icon name="lock" />비공개</>}
                    </span>
                    {!isOwner && <span className="text-xs text-blue-700">공동 편집</span>}
                  </div>
                  {sheet.artistName && <p className="text-xs text-gray-600 mt-1 truncate">{sheet.artistName}</p>}
                  <p className={`font-medium text-gray-800 truncate ${sheet.artistName ? '' : 'mt-1'}`}>
                    {sheet.songTitle || '제목 없음'}
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {new Date(sheet.updatedAt).toLocaleDateString('ko-KR')}
                  </p>
                </>

                // 고르는 중에는 카드 전체가 체크박스가 된다. 남이 공유한 콜표는 초대할 권한이 없어 고를 수 없다
                if (picked) return (
                  <label key={sheet.id}
                    className={`flex items-center gap-3 rounded-[21px] border p-4 ${!isOwner ? 'border-gray-100 bg-white opacity-50' : picked.has(sheet.id) ? 'cursor-pointer border-gray-800 bg-gray-50' : 'cursor-pointer border-gray-100 bg-white'}`}>
                    <input type="checkbox" aria-label={`${sheet.songTitle || '제목 없음'} 선택`} disabled={!isOwner} checked={picked.has(sheet.id)}
                      onChange={event => setPickedSheets([sheet.id], event.target.checked)} className="size-5 shrink-0 accent-gray-800" />
                    <div className="flex-1 min-w-0">
                      {info}
                      <TagButtons tags={sheet.tags} />
                    </div>
                  </label>
                )

                return (
                <div key={sheet.id}
                  className="bg-white rounded-[21px] border border-gray-100 p-4">
                  <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    {/* 비공개 콜표는 공개 화면이 없어서 에디터로 연다 */}
                    <Link href={sheet.isPublic ? `/sheet/${sheet.id}` : `/editor?id=${sheet.id}`} className="block">
                      {info}
                    </Link>
                    <TagButtons tags={sheet.tags} onSelect={selectTag} />
                  </div>
                  {/* 좁은 화면에서는 초대 버튼을 아래로 내려 제목 자리를 지킨다 */}
                  <div className="flex flex-col items-end sm:flex-row sm:items-center gap-2 ml-3 shrink-0">
                    <div className="flex gap-2">
                    <button onClick={() => router.push(`/editor?id=${sheet.id}`)}
                      className="touch-command text-xs px-3 py-1.5 rounded border border-gray-200 text-gray-600 hover:text-gray-700">
                      편집</button>
                    {isOwner && <button onClick={() => handleDelete(sheet.id)}
                      className="touch-command text-xs px-3 py-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50 active:bg-red-100">
                      삭제</button>}
                    </div>
                    {isOwner && <CollaboratorManager sheetId={sheet.id} sheetTitle={sheet.songTitle || ''}
                      onInviteMany={ownSheets.length > 1 ? () => setPicked(new Set([sheet.id])) : undefined}
                      className="touch-icon inline-flex items-center justify-center text-xs px-3 py-1.5 rounded border border-gray-200 text-gray-600 hover:text-gray-700" />}
                  </div>
                  </div>
                </div>
                )
              })}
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
                  className="bg-white rounded-[21px] border border-gray-100 p-4 flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <Link href={`/sheet/${bookmark.sheetId}`} className="block">
                      {bookmark.sheet.artistName && (
                        <p className="text-xs text-gray-600">{bookmark.sheet.artistName}</p>
                      )}
                      <p className="font-medium text-gray-800 truncate">
                        {bookmark.sheet.songTitle || '제목 없음'}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-xs text-gray-600">
                          {new Date(bookmark.sheet.updatedAt).toLocaleDateString('ko-KR')}
                        </p>
                        {bookmark.sheet.user?.nickname && (
                          <p className="text-xs text-gray-600">by {bookmark.sheet.user.nickname}</p>
                        )}
                        {bookmark.sheet._count.likes > 0 && (
                          <p className="flex items-center gap-1 text-xs text-red-400"><Icon name="heart" />{bookmark.sheet._count.likes}</p>
                        )}
                      </div>
                    </Link>
                    <TagButtons tags={bookmark.sheet.tags} onSelect={selectTag} />
                  </div>
                  <button
                    onClick={() => handleRemoveBookmark(bookmark.sheetId)}
                    className="touch-command inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded border border-gray-200 text-gray-600 hover:text-red-600 ml-3 shrink-0">
                    <Icon name="bookmark" />해제</button>
                </div>
              ))}
            </div>
          )
        )}
      </main>

      {picked && (
        <BulkInviteBar
          selected={ownSheets.filter(sheet => picked.has(sheet.id))}
          selectAllLabel={`${searching ? '검색 결과 ' : ''}전체 ${allPicked ? '해제' : '선택'}`}
          onSelectAll={pickable.length ? () => setPickedSheets(pickable.map(sheet => sheet.id), !allPicked) : undefined}
          onExit={() => setPicked(null)}
        />
      )}
    </div>
  )
}
