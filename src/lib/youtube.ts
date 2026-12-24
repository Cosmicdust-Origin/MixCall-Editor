// YouTube URL 파싱 헬퍼

function parseYouTubeStartSeconds(u: URL): number | undefined {
  const rawTime = u.searchParams.get('t') ?? u.searchParams.get('start') ?? u.hash.match(/(?:^#|[&#])t=([^&]+)/)?.[1]
  if (!rawTime) return undefined

  const value = rawTime.trim().toLowerCase()
  if (/^\d+$/.test(value)) return Number(value)

  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
  if (!match) return undefined

  const hours = Number(match[1] ?? 0)
  const minutes = Number(match[2] ?? 0)
  const seconds = Number(match[3] ?? 0)
  const total = hours * 3600 + minutes * 60 + seconds
  return total > 0 ? total : undefined
}

export function parseYouTubeUrl(url: string): { id: string; start?: number } | null {
  try {
    const u = new URL(url)
    const host = u.hostname.replace('www.', '')
    if (host !== 'youtube.com' && host !== 'youtu.be') return null

    let videoId: string | null = null
    if (host === 'youtu.be') {
      videoId = u.pathname.slice(1).split('?')[0]
    } else if (u.pathname === '/watch') {
      videoId = u.searchParams.get('v')
    } else if (u.pathname.startsWith('/shorts/')) {
      videoId = u.pathname.replace('/shorts/', '').split('?')[0]
    } else if (u.pathname.startsWith('/embed/')) {
      videoId = u.pathname.replace('/embed/', '').split('?')[0]
    }
    if (!videoId) return null
    return { id: videoId, start: parseYouTubeStartSeconds(u) }
  } catch {
    return null
  }
}
