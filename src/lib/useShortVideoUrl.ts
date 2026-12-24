import { useEffect, useRef, useState } from 'react'
import { isTikTokShortUrl } from '@/lib/video'

export type ShortUrlError = 'not_found' | 'photo' | 'network'
export type ShortUrlStatus = 'idle' | 'resolving' | ShortUrlError

const DEBOUNCE_MS = 300

async function resolveShortUrl(url: string, signal: AbortSignal): Promise<{ url: string } | { error: ShortUrlError }> {
  try {
    const res = await fetch(`/api/tiktok/resolve?url=${encodeURIComponent(url)}`, { signal })
    const data = await res.json()
    if (res.ok && typeof data.url === 'string') return { url: data.url }
    return { error: data.error === 'not_found' || data.error === 'photo' ? data.error : 'network' }
  } catch {
    return { error: 'network' }
  }
}

// 입력한 주소가 틱톡 짧은 공유 주소면 원래 영상 주소로 바꿔 onResolved로 알려준다
export function useShortVideoUrl(value: string, onResolved: (url: string) => void): ShortUrlStatus {
  const url = value.trim()
  const isShort = isTikTokShortUrl(url)
  const [failed, setFailed] = useState<{ url: string; error: ShortUrlError } | null>(null)

  // 응답을 기다리는 동안 다른 블록이 편집될 수 있어 항상 최신 콜백을 부른다
  const onResolvedRef = useRef(onResolved)
  useEffect(() => {
    onResolvedRef.current = onResolved
  })

  useEffect(() => {
    if (!isShort) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const result = await resolveShortUrl(url, controller.signal)
      if (controller.signal.aborted) return
      if ('url' in result) onResolvedRef.current(result.url)
      else setFailed({ url, error: result.error })
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [url, isShort])

  if (!isShort) return 'idle'
  return failed?.url === url ? failed.error : 'resolving'
}
