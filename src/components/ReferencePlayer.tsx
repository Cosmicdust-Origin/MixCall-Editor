'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import VideoEmbed from '@/components/VideoEmbed'
import { PLAYER_SEEK_EVENT, registerPlayer } from '@/lib/playerBus'
import { getSheetSectionVideo, parseYouTubeUrl, pauseOtherYouTubeEmbeds } from '@/lib/youtube'
import type { ReferenceVideo } from '@/types'

const PINNED_KEY = 'mix-call-editor:player-pinned'
const PINNED_EVENT = 'mixcall:player-pinned'

function subscribePinned(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener(PINNED_EVENT, callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(PINNED_EVENT, callback)
  }
}

// '0' 만 끔, 그 외/없음은 켬 (기기별 설정)
function getPinnedSnapshot(): boolean {
  try {
    return localStorage.getItem(PINNED_KEY) !== '0'
  } catch {
    return true
  }
}

function getPinnedServerSnapshot(): boolean {
  return true
}

interface PlayerState {
  activeIndex: number
  pendingStart: number | null
  autoplay: boolean
  nonce: number
}

function postCommand(iframe: HTMLIFrameElement | null, func: string, args: unknown[]) {
  iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube.com')
}

// 곡 전체 참고영상: 탭으로 고르는 단일 플레이어. 스크롤해도 상단에 고정할 수 있다
export default function ReferencePlayer({ videos }: { videos: ReferenceVideo[] }) {
  const [state, setState] = useState<PlayerState>({ activeIndex: 0, pendingStart: null, autoplay: false, nonce: 0 })
  const [stuck, setStuck] = useState(false)
  const pinned = useSyncExternalStore(subscribePinned, getPinnedSnapshot, getPinnedServerSnapshot)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const loadedRef = useRef(false)

  const { activeIndex } = state
  const sectionVideoId = getSheetSectionVideo(videos)?.id ?? null

  // 구간 ▶ 버튼이 이 플레이어를 쓸 수 있도록 등록.
  // 고정을 끄면 플레이어가 화면 밖에 있으므로 등록을 풀어 구간 ▶가 그 자리에 펼쳐지게 한다
  useEffect(() => registerPlayer(pinned ? sectionVideoId : null), [sectionVideoId, pinned])

  // 구간 ▶ 요청: 같은 영상이 이미 로드돼 있으면 postMessage, 아니면 시작 시각을 달아 다시 마운트
  useEffect(() => {
    const onSeek = (event: Event) => {
      const { videoId, time } = (event as CustomEvent<{ videoId: string; time: number }>).detail
      const targetIndex = videos.findIndex(v => parseYouTubeUrl(v.url)?.id === videoId)
      if (targetIndex < 0) return

      const iframe = iframeRef.current
      if (targetIndex !== activeIndex || !loadedRef.current || !iframe) {
        loadedRef.current = false
        pauseOtherYouTubeEmbeds(null)
        setState(prev => ({ activeIndex: targetIndex, pendingStart: time, autoplay: true, nonce: prev.nonce + 1 }))
        return
      }
      pauseOtherYouTubeEmbeds(iframe)
      postCommand(iframe, 'seekTo', [time, true])
      postCommand(iframe, 'playVideo', [])
    }
    window.addEventListener(PLAYER_SEEK_EVENT, onSeek)
    return () => window.removeEventListener(PLAYER_SEEK_EVENT, onSeek)
  }, [videos, activeIndex])

  // 고정된 채로 화면 위로 올라갔는지 감지 (그림자 표시용 — 크기는 바꾸지 않는다.
  // 고정 순간 크기가 바뀌면 브라우저 스크롤 보정과 엇갈려 본문이 튄다)
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(([entry]) => {
      setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0)
    })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  const isStuck = pinned && stuck

  if (videos.length === 0) return null

  const selectTab = (index: number) => {
    if (index === activeIndex) return
    loadedRef.current = false
    setState(prev => ({ activeIndex: index, pendingStart: null, autoplay: false, nonce: prev.nonce + 1 }))
  }

  const togglePinned = () => {
    try {
      localStorage.setItem(PINNED_KEY, getPinnedSnapshot() ? '0' : '1')
    } catch {
      // 저장 실패는 무시
    }
    window.dispatchEvent(new Event(PINNED_EVENT))
  }

  const safeIndex = Math.min(activeIndex, videos.length - 1)
  const video = videos[safeIndex]
  const parsed = parseYouTubeUrl(video.url)
  const label = video.label?.trim() || `영상 ${safeIndex + 1}`

  let src = ''
  if (parsed) {
    const params = new URLSearchParams()
    const start = state.pendingStart ?? parsed.start
    if (start !== undefined) params.set('start', String(start))
    params.set('enablejsapi', '1')
    params.set('playsinline', '1')
    if (state.autoplay) params.set('autoplay', '1')
    src = `https://www.youtube.com/embed/${parsed.id}?${params.toString()}`
  }

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" />
      <div
        className={`mb-4 bg-white rounded-xl border border-gray-100 shadow-sm p-3 ${pinned ? 'sticky top-0 z-30' : ''} ${isStuck ? 'shadow-md' : ''}`}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-2">
          <p className="text-xs font-medium text-gray-400">🎬 참고영상</p>
          {videos.length > 1 && (
            <div className="flex gap-1 overflow-x-auto min-w-0">
              {videos.map((v, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={i === safeIndex}
                  onClick={() => selectTab(i)}
                  className={`text-xs px-2.5 py-1 rounded-full border whitespace-nowrap ${
                    i === safeIndex
                      ? 'bg-gray-800 border-gray-800 text-white'
                      : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {v.label?.trim() || `영상 ${i + 1}`}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            aria-pressed={pinned}
            aria-label="상단 고정"
            onClick={togglePinned}
            className={`ml-auto text-xs px-2 py-1 rounded-full border border-gray-200 text-gray-500 hover:bg-gray-50 ${pinned ? '' : 'opacity-40'}`}
          >
            📌 고정
          </button>
        </div>
        {parsed ? (
          // PC에서는 고정 여부와 상관없이 450px (모바일은 YouTube 최소 크기 때문에 전체 폭)
          <div className="sm:max-w-[450px] sm:mx-auto">
            <div className="relative w-full" style={{ paddingTop: '56.25%' }}>
              <iframe
                key={`${safeIndex}-${state.nonce}`}
                ref={iframeRef}
                src={src}
                onLoad={() => {
                  loadedRef.current = true
                }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={label}
                className="absolute inset-0 w-full h-full rounded-lg"
              />
            </div>
          </div>
        ) : (
          <VideoEmbed key={safeIndex} url={video.url} label={video.label} compact={false} />
        )}
      </div>
    </>
  )
}
