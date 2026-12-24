'use client'

import { useEffect, useImperativeHandle, useRef } from 'react'
import { buildEmbedSrc, postTikTokCommand, type PlayableVideo } from '@/lib/video'

// 소리를 켠 직후 이 시간 안에 멈추면 브라우저가 소리를 막은 것으로 본다
const SOUND_BLOCK_WINDOW_MS = 1500

interface Props {
  video: PlayableVideo
  start?: number
  autoplay?: boolean
  title: string
  className?: string
  lazy?: boolean
  onReady?: () => void
  ref?: React.Ref<HTMLIFrameElement>
}

// 영상이나 시작 시각이 바뀌면 부르는 쪽에서 key로 다시 마운트한다
export default function EmbedIframe({ video, start, autoplay, title, className, lazy, onReady, ref }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const onReadyRef = useRef(onReady)
  const { provider } = video

  useImperativeHandle(ref, () => iframeRef.current as HTMLIFrameElement, [])

  // 부모가 다시 렌더링돼도 아래 메시지 리스너의 상태가 초기화되지 않도록 ref에 둔다
  useEffect(() => {
    onReadyRef.current = onReady
  })

  // TikTok은 재생이 한 번 시작돼야 메시지를 보내고 명령을 받는다
  useEffect(() => {
    if (provider !== 'tiktok') return
    let ready = false
    let unmutedAt: number | null = null
    let fellBack = false

    const onMessage = (event: MessageEvent) => {
      const iframe = iframeRef.current
      if (!iframe || event.origin !== 'https://www.tiktok.com' || event.source !== iframe.contentWindow) return
      const data = event.data as { type?: string; value?: unknown; 'x-tiktok-player'?: boolean } | null
      if (!data?.['x-tiktok-player']) return

      if (!ready && (data.type === 'onPlayerReady' || data.type === 'onStateChange' || data.type === 'onCurrentTime')) {
        ready = true
        onReadyRef.current?.()
        if (autoplay && start !== undefined) {
          postTikTokCommand(iframe, 'seekTo', start)
          postTikTokCommand(iframe, 'play')
        }
      }

      if (!autoplay || data.type !== 'onStateChange') return
      // 자동재생은 음소거로 시작하고, 재생이 시작되기 전의 unMute는 무시된다
      if (data.value === 1 && unmutedAt === null) {
        unmutedAt = Date.now()
        postTikTokCommand(iframe, 'unMute')
      } else if (data.value === 2 && unmutedAt !== null && !fellBack && Date.now() - unmutedAt <= SOUND_BLOCK_WINDOW_MS) {
        // 소리가 막히면(iOS) 음소거로라도 이어서 재생
        fellBack = true
        postTikTokCommand(iframe, 'mute')
        postTikTokCommand(iframe, 'play')
      }
    }

    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [provider, start, autoplay])

  return (
    <iframe
      ref={iframeRef}
      src={buildEmbedSrc(video, { start, autoplay })}
      onLoad={provider === 'youtube' ? () => onReady?.() : undefined}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
      allowFullScreen
      loading={lazy ? 'lazy' : undefined}
      title={title}
      className={className}
    />
  )
}
