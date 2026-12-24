'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'
import Icon from '@/components/Icon'

interface Comment {
  id: string
  userId: string
  content: string
  createdAt: string
  user: { nickname: string | null }
  replies: {
    id: string
    userId: string
    content: string
    createdAt: string
    user: { nickname: string | null }
  }[]
}

// 실패하면 null (이전 목록을 유지한다)
async function loadComments(sheetId: string): Promise<Comment[] | null> {
  try {
    const res = await fetch(`/api/comments?sheetId=${sheetId}`)
    if (!res.ok) return null
    const data = await res.json()
    return Array.isArray(data) ? data : null
  } catch {
    return null
  }
}

export default function Comments({ sheetId }: { sheetId: string }) {
  const [comments, setComments] = useState<Comment[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [input, setInput] = useState('')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [replyInput, setReplyInput] = useState('')
  const [loading, setLoading] = useState(false)

  const [loadedSheetId, setLoadedSheetId] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    const refresh = async () => {
      const list = await loadComments(sheetId)
      if (list && !cancelled) setComments(list)
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })
    refresh().then(() => {
      if (!cancelled) setLoadedSheetId(sheetId)
    })
    window.addEventListener('comments:refresh', refresh)
    return () => {
      cancelled = true
      window.removeEventListener('comments:refresh', refresh)
    }
  }, [sheetId])

  // 댓글은 이동한 뒤에 불러와지므로 첫 로딩이 끝나면 한 번 더 맞춰 스크롤한다
  useEffect(() => {
    const root = rootRef.current
    if (!loadedSheetId || !root) return
    // 상단에 고정된 참고영상이 댓글 제목을 가리지 않게 그 높이만큼 여백을 둔다
    const player = document.querySelector<HTMLElement>('[data-pinned-player]')
    if (player) root.style.scrollMarginTop = `${player.offsetHeight + 8}px`
    if (window.location.hash === '#comments') root.scrollIntoView()
  }, [loadedSheetId])

  const fetchComments = async () => {
    const list = await loadComments(sheetId)
    if (list) setComments(list)
  }

  const getToken = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    return session?.access_token
  }

  const handleSubmit = async () => {
    if (!input.trim()) return
    setLoading(true)
    const token = await getToken()
    await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sheetId, content: input }),
    })
    setInput('')
    await fetchComments()
    setLoading(false)
  }

  const handleReply = async (parentId: string) => {
    if (!replyInput.trim()) return
    setLoading(true)
    const token = await getToken()
    await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sheetId, content: replyInput, parentId }),
    })
    setReplyInput('')
    setReplyTo(null)
    await fetchComments()
    setLoading(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('삭제할까요?')) return
    const token = await getToken()
    await fetch(`/api/comments/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
    await fetchComments()
  }

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

  const totalCount = comments.reduce((sum, c) => sum + 1 + c.replies.length, 0)

  return (
    <div ref={rootRef} id="comments" className="mt-8 scroll-mt-4">
      <h3 className="flex items-center gap-1 font-bold text-gray-700 mb-4">
        <Icon name="comment" />
        <span>댓글 {totalCount > 0 ? `${totalCount}개` : ''}</span>
      </h3>

      {/* 댓글 목록 */}
      <div className="flex flex-col gap-4 mb-6">
        {comments.map(comment => (
          <div key={comment.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            {/* 댓글 본문 */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-medium text-gray-700">
                    {comment.user.nickname || '익명'}
                  </span>
                  <span className="text-xs text-gray-300">{formatDate(comment.createdAt)}</span>
                </div>
                <p className="text-sm text-gray-800 leading-relaxed">{comment.content}</p>
              </div>
              <div className="flex gap-1 shrink-0">
                {user && (
                  <button
                    onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id)}
                    className="text-xs px-2 py-1 rounded border border-gray-200 text-gray-400 hover:text-gray-600">
                    답글
                  </button>
                )}
                {user?.id === comment.userId && (
                  <button
                    onClick={() => handleDelete(comment.id)}
                    className="text-xs px-2 py-1 rounded border border-red-100 text-red-300 hover:text-red-500">
                    삭제
                  </button>
                )}
              </div>
            </div>

            {/* 답글 */}
            {comment.replies.length > 0 && (
              <div className="mt-3 flex flex-col gap-3 pl-4 border-l-2 border-gray-100">
                {comment.replies.map(reply => (
                  <div key={reply.id} className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-gray-700">
                          {reply.user.nickname || '익명'}
                        </span>
                        <span className="text-xs text-gray-300">{formatDate(reply.createdAt)}</span>
                      </div>
                      <p className="text-sm text-gray-800 leading-relaxed">{reply.content}</p>
                    </div>
                    {user?.id === reply.userId && (
                      <button
                        onClick={() => handleDelete(reply.id)}
                        className="text-xs px-2 py-1 rounded border border-red-100 text-red-300 hover:text-red-500 shrink-0">
                        삭제
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* 답글 입력 */}
            {replyTo === comment.id && user && (
              <div className="mt-3 flex gap-2 pl-4">
                <input
                  value={replyInput}
                  onChange={e => setReplyInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleReply(comment.id)}
                  placeholder="답글 입력..."
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-gray-400 text-gray-800"
                />
                <button
                  onClick={() => handleReply(comment.id)}
                  disabled={loading || !replyInput.trim()}
                  className="text-xs px-3 py-2 rounded-lg bg-gray-900 text-white disabled:opacity-30">
                  등록
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 댓글 입력 */}
      {user ? (
        <div className="flex gap-2">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSubmit()}
            placeholder="댓글을 입력하세요..."
            className="flex-1 border border-gray-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-gray-400 text-gray-800 bg-white shadow-sm"
          />
          <button
            onClick={handleSubmit}
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-lg bg-gray-900 text-white text-sm hover:bg-gray-700 disabled:opacity-30 transition-colors shrink-0">
            등록
          </button>
        </div>
      ) : (
        <div className="text-center py-4 text-gray-300 text-sm border border-dashed border-gray-200 rounded-xl">
          댓글은 로그인한 사용자만 작성할 수 있어요
        </div>
      )}
    </div>
  )
}