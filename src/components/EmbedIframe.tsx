'use client'

import { useEffect, useImperativeHandle, useRef } from 'react'
import { buildEmbedSrc, postTikTokCommand, type PlayableVideo } from '@/lib/video'

// 소리를 켠 직후 이 시간 안에 멈추면 브라우저가 소리를 막은 것으로 본다
const SOUND_BLOCK_WINDOW_MS = 1500
// 재생 시작 후 이 시간까지만 자동재생의 음소거를 푼다 (그 뒤의 음소거는 사용자가 누른 것)
const AUTO_UNMUTE_WINDOW_MS = 3000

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
    let playingAt: number | null = null
    let unmutedAt: number | null = null
    let soundOn = false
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

      if (!autoplay || fellBack) return
      const now = Date.now()
      const started = data.type === 'onStateChange' && data.value === 1 && playingAt === null
      if (started) playingAt = now
      if (data.type === 'onMute' && data.value === false) soundOn = true

      // 자동재생은 음소거로 시작하고, 재생 전의 unMute는 무시된다. 음소거 알림이 재생 시작보다
      // 늦게 오면 앞서 보낸 unMute가 덮이므로, 둘 중 어느 쪽이 나중에 와도 다시 켠다
      const muted = data.type === 'onMute' && data.value === true
      if ((started || muted) && !soundOn && playingAt !== null && now - playingAt <= AUTO_UNMUTE_WINDOW_MS) {
        unmutedAt = now
        postTikTokCommand(iframe, 'unMute')
      } else if (data.type === 'onStateChange' && data.value === 2 && unmutedAt !== null && now - unmutedAt <= SOUND_BLOCK_WINDOW_MS) {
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
      className={`media-outline ${className ?? ''}`}
    />
  )
}
