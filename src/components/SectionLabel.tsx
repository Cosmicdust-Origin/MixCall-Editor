'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import EmbedIframe from '@/components/EmbedIframe'
import { getPlayerVideoKey, requestSeek, subscribePlayer } from '@/lib/playerBus'
import { formatTime } from '@/lib/sectionTime'
import { parseVideoKey, pauseOtherEmbeds } from '@/lib/video'
import Icon from '@/components/Icon'

const OPEN_EVENT = 'mixcall:section-player'

interface Props {
  blockId: string
  label: string
  comment?: string
  badgeClass: string
  time: number | null
  videoKey: string | null
}

// 구간 라벨 배지. 시각과 참고영상이 있으면 눌러서 그 시각부터 인라인 재생한다
export default function SectionLabel({ blockId, label, comment, badgeClass, time, videoKey }: Props) {
  const [open, setOpen] = useState(false)
  const pinnedVideoKey = useSyncExternalStore(subscribePlayer, getPlayerVideoKey, () => null)

  // 다른 구간이 열리면 이 구간은 닫는다 (한 번에 하나만 재생)
  useEffect(() => {
    const onOpen = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== blockId) setOpen(false)
    }
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [blockId])

  const commentText = comment?.trim()
  const commentEl = commentText ? (
    <span className="text-xs font-medium text-gray-600 whitespace-pre-wrap">{commentText}</span>
  ) : null

  if (time === null || videoKey === null) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-h-6">
        <span className={`text-xs font-bold px-2 py-0.5 rounded ${badgeClass}`}>{label}</span>
        {commentEl}
      </div>
    )
  }

  // 상단 고정 플레이어가 같은 영상을 들고 있으면 인라인 대신 그 플레이어를 해당 시각으로 이동
  if (pinnedVideoKey === videoKey) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-h-6">
        <button
          type="button"
          onClick={() => requestSeek(videoKey, time)}
          aria-label={`${label} 구간 ${formatTime(time)}부터 상단 영상에서 재생`}
          className={`text-xs font-bold px-2 py-0.5 rounded ${badgeClass} inline-flex items-center gap-1 hover:opacity-80 transition-opacity`}
        >
          {label}
          <Icon name="play" className="opacity-80 translate-x-0.5" />
        </button>
        {commentEl}
      </div>
    )
  }

  const toggle = () => {
    if (open) {
      setOpen(false)
      return
    }
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: blockId }))
    // 새 iframe은 아직 마운트 전이라 페이지의 기존 임베드를 모두 멈추면 된다
    pauseOtherEmbeds(null)
    setOpen(true)
  }

  const video = parseVideoKey(videoKey)

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-h-6">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={`${label} 구간 영상 ${open ? '닫기' : `${formatTime(time)}부터 재생`}`}
          className={`text-xs font-bold px-2 py-0.5 rounded ${badgeClass} inline-flex items-center gap-1 hover:opacity-80 transition-opacity`}
        >
          {label}
          <Icon name={open ? 'stop' : 'play'} className={open ? 'opacity-80' : 'opacity-80 translate-x-0.5'} />
        </button>
        {commentEl}
      </div>
      {open && video && (
        <div className="mt-2 mb-1">
          <div className="relative w-full" style={{ paddingTop: '56.25%' }}>
            <EmbedIframe
              key={`${videoKey}-${time}`}
              video={video}
              start={time}
              autoplay
              title={`${label} 구간 영상`}
              className="absolute inset-0 w-full h-full rounded-lg"
            />
          </div>
        </div>
      )}
    </>
  )
}
