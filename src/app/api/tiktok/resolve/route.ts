import { NextRequest, NextResponse } from 'next/server'
import { getTikTokShortUrl, isTikTokPhotoUrl, toTikTokVideoUrl } from '@/lib/video'

const MAX_HOPS = 3
const TIMEOUT_MS = 5000

// GET /api/tiktok/resolve?url=짧은주소 — 틱톡 짧은 공유 주소를 원래 영상 주소로 바꾼다
export async function GET(req: NextRequest) {
  // 서버가 임의의 주소로 요청하지 않도록 틱톡 짧은 주소만 받고, 이동도 그 안에서만 따라간다
  let next = getTikTokShortUrl(req.nextUrl.searchParams.get('url') ?? '')
  if (!next) return NextResponse.json({ error: 'unsupported' }, { status: 400 })

  const signal = AbortSignal.timeout(TIMEOUT_MS)
  try {
    for (let hop = 0; hop < MAX_HOPS && next; hop++) {
      const res: Response = await fetch(next, { redirect: 'manual', cache: 'no-store', signal })
      if (res.status >= 500 || res.status === 429) return NextResponse.json({ error: 'network' }, { status: 502 })

      const location = res.headers.get('location')
      if (!location) break
      const target = new URL(location, next).toString()

      // 원본 주소에는 공유한 사람을 추적하는 값(_t 등)이 붙어 있어 그대로 돌려주지 않는다
      const url = toTikTokVideoUrl(target)
      if (url) {
        return NextResponse.json({ url }, { headers: { 'Cache-Control': 'public, s-maxage=86400' } })
      }
      if (isTikTokPhotoUrl(target)) return NextResponse.json({ error: 'photo' }, { status: 422 })
      next = getTikTokShortUrl(target)
    }
    // 만료되거나 없는 주소는 틱톡 메인으로 이동한다
    return NextResponse.json({ error: 'not_found' }, { status: 404 })
  } catch {
    return NextResponse.json({ error: 'network' }, { status: 502 })
  }
}
