// 재생 가능한 영상(YouTube, TikTok)의 파싱과 임베드 제어 헬퍼 (서버/클라이언트 공용)
import { parseYouTubeUrl } from './youtube'

export type VideoProvider = 'youtube' | 'tiktok'

export interface PlayableVideo {
  provider: VideoProvider
  id: string
  start?: number
}

const YOUTUBE_ORIGIN = 'https://www.youtube.com'
const TIKTOK_ORIGIN = 'https://www.tiktok.com'

const TIKTOK_HOSTS = ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']
const TIKTOK_SHORT_HOSTS = ['vm.tiktok.com', 'vt.tiktok.com']
// 사진 게시물(/photo/)은 재생할 영상이 없어 제외
const TIKTOK_PATHS = [
  /^\/@[^/]*\/video\/([1-9]\d*)\/?$/,
  /^\/player\/v1\/([1-9]\d*)\/?$/,
  /^\/embed\/(?:v2\/)?([1-9]\d*)\/?$/,
  /^\/v\/([1-9]\d*)\.html$/,
]

export function parseTikTokUrl(url: string): { id: string } | null {
  try {
    const u = new URL(url)
    if (!TIKTOK_HOSTS.includes(u.hostname)) return null
    for (const pattern of TIKTOK_PATHS) {
      const id = u.pathname.match(pattern)?.[1]
      if (id) return { id }
    }
    return null
  } catch {
    return null
  }
}

// 짧은 공유 주소(영상 id가 없는 주소)면 호스트와 경로만 남긴 https 주소를, 아니면 null을 돌려준다
export function getTikTokShortUrl(url: string): string | null {
  try {
    const u = new URL(url)
    const isShort = TIKTOK_SHORT_HOSTS.includes(u.hostname)
      ? /^\/[A-Za-z0-9]+\/?$/.test(u.pathname)
      : ['tiktok.com', 'www.tiktok.com'].includes(u.hostname) && /^\/t\/[A-Za-z0-9]+\/?$/.test(u.pathname)
    return isShort ? `https://${u.hostname}${u.pathname}` : null
  } catch {
    return null
  }
}

export function isTikTokShortUrl(url: string): boolean {
  return getTikTokShortUrl(url) !== null
}

// 추적 파라미터를 뗀 표준 영상 주소. 영상 주소가 아니면 null
export function toTikTokVideoUrl(url: string): string | null {
  const id = parseTikTokUrl(url)?.id
  if (!id) return null
  const user = new URL(url).pathname.match(/^\/(@[^/]*)\//)?.[1] ?? '@'
  return `${TIKTOK_ORIGIN}/${user}/video/${id}`
}

export function isTikTokPhotoUrl(url: string): boolean {
  try {
    const u = new URL(url)
    return TIKTOK_HOSTS.includes(u.hostname) && /^\/@[^/]*\/photo\/\d+/.test(u.pathname)
  } catch {
    return false
  }
}

export function parsePlayableVideo(url: string): PlayableVideo | null {
  const youtube = parseYouTubeUrl(url)
  if (youtube) return { provider: 'youtube', id: youtube.id, start: youtube.start }
  const tiktok = parseTikTokUrl(url)
  return tiktok ? { provider: 'tiktok', id: tiktok.id } : null
}

export function getVideoKey(video: PlayableVideo): string {
  return `${video.provider}:${video.id}`
}

export function parseVideoKey(key: string): PlayableVideo | null {
  const separator = key.indexOf(':')
  const provider = key.slice(0, separator)
  const id = key.slice(separator + 1)
  if ((provider !== 'youtube' && provider !== 'tiktok') || !id) return null
  return { provider, id }
}

export function buildEmbedSrc(video: PlayableVideo, { start, autoplay }: { start?: number; autoplay?: boolean }): string {
  const params = new URLSearchParams()
  if (video.provider === 'tiktok') {
    // TikTok 플레이어에는 시작 시각 파라미터가 없다
    params.set('rel', '0')
    if (autoplay) params.set('autoplay', '1')
    return `${TIKTOK_ORIGIN}/player/v1/${video.id}?${params.toString()}`
  }
  if (start !== undefined) params.set('start', String(start))
  params.set('enablejsapi', '1')
  params.set('playsinline', '1')
  if (autoplay) params.set('autoplay', '1')
  return `${YOUTUBE_ORIGIN}/embed/${video.id}?${params.toString()}`
}

function postYouTubeCommand(iframe: HTMLIFrameElement, func: string, args: unknown[] = []) {
  iframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YOUTUBE_ORIGIN)
}

export function postTikTokCommand(iframe: HTMLIFrameElement, type: string, value?: number) {
  iframe.contentWindow?.postMessage({ type, value, 'x-tiktok-player': true }, TIKTOK_ORIGIN)
}

// 페이지의 다른 임베드를 일시정지 (YouTube는 enablejsapi=1 인 iframe에만 먹힌다)
export function pauseOtherEmbeds(except?: HTMLIFrameElement | null) {
  document.querySelectorAll<HTMLIFrameElement>('iframe[src*="youtube.com/embed/"]').forEach(iframe => {
    if (iframe !== except) postYouTubeCommand(iframe, 'pauseVideo')
  })
  document.querySelectorAll<HTMLIFrameElement>('iframe[src*="tiktok.com/player/v1/"]').forEach(iframe => {
    if (iframe !== except) postTikTokCommand(iframe, 'pause')
  })
}

export function seekEmbed(iframe: HTMLIFrameElement, provider: VideoProvider, time: number) {
  if (provider === 'tiktok') {
    postTikTokCommand(iframe, 'seekTo', time)
    postTikTokCommand(iframe, 'play')
    return
  }
  postYouTubeCommand(iframe, 'seekTo', [time, true])
  postYouTubeCommand(iframe, 'playVideo')
}

// 콜표 대표 영상: 참고영상 중 목록 순서상 첫 재생 가능 링크 (start는 링크의 시작 시각, 없으면 0)
export function getSheetSectionVideo(
  videos: { url: string }[] | undefined,
): { key: string; provider: VideoProvider; start: number } | null {
  for (const video of videos ?? []) {
    const parsed = parsePlayableVideo(video.url)
    if (parsed) return { key: getVideoKey(parsed), provider: parsed.provider, start: parsed.start ?? 0 }
  }
  return null
}

// 구간 블록의 재생 영상: 블록 자신의 영상 링크 → 콜표 대표 영상 순
export function getSectionVideoKey(block: { referenceUrl?: string }, sheetVideoKey: string | null): string | null {
  const own = block.referenceUrl ? parsePlayableVideo(block.referenceUrl) : null
  return own ? getVideoKey(own) : sheetVideoKey
}
