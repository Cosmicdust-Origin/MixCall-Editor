import { ImageResponse } from 'next/og'
import { NextRequest } from 'next/server'

// Phosphor의 fill 모양 경로. satori가 Phosphor 컴포넌트(svg 안의 Fragment)를 그리지 못해 직접 옮겼다
const ICON_PATHS = {
  megaphone: 'M200,72H160.2c-2.91-.17-53.62-3.74-101.91-44.24A16,16,0,0,0,32,40V200a16,16,0,0,0,26.29,12.25c37.77-31.68,77-40.76,93.71-43.3v31.72A16,16,0,0,0,159.12,214l11,7.33A16,16,0,0,0,194.5,212l11.77-44.36A48,48,0,0,0,200,72ZM179,207.89l0,.11-11-7.33V168h21.6ZM200,152H168V88h32a32,32,0,1,1,0,64Z',
  bookmark: 'M184,32H72A16,16,0,0,0,56,48V224a8,8,0,0,0,12.24,6.78L128,193.43l59.77,37.35A8,8,0,0,0,200,224V48A16,16,0,0,0,184,32Z',
  clipboard: 'M200,32H163.74a47.92,47.92,0,0,0-71.48,0H56A16,16,0,0,0,40,48V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm-72,0a32,32,0,0,1,32,32H96A32,32,0,0,1,128,32Zm32,128H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Z',
}

function OgIcon({ name, color }: { name: keyof typeof ICON_PATHS; color: string }) {
  return (
    <svg width={32} height={32} viewBox="0 0 256 256" fill={color}>
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const title = searchParams.get('title') || '콜표'
  const artist = searchParams.get('artist') || ''
  const author = searchParams.get('author') || ''
  // 예전에 캐시된 링크는 subtitle 앞에 클립보드 이모지를 붙여 보낸다
  const tagSubtitle = (searchParams.get('subtitle') || '').replace(/^\u{1F4CB}\s*/u, '')
  const subtitle = tagSubtitle || (author ? `콜/믹스표 by ${author}` : '')

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          background: 'radial-gradient(circle at center, #1a0000 0%, #000000 70%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
          color: 'white',
        }}
      >
        {/* 스포트라이트 효과 */}
        <div style={{
          position: 'absolute',
          top: '-200px',
          left: '50%',
          width: '800px',
          height: '900px',
          marginLeft: '-400px',
          background: 'radial-gradient(ellipse at center, rgba(239,68,68,0.15), transparent 70%)',
          display: 'flex',
        }} />

        {/* 좌측 하단 글로우 */}
        <div style={{
          position: 'absolute',
          bottom: '-100px',
          left: '-100px',
          width: '400px',
          height: '400px',
          background: 'radial-gradient(circle, rgba(239,68,68,0.12), transparent 70%)',
          display: 'flex',
        }} />

        {/* 우측 상단 글로우 */}
        <div style={{
          position: 'absolute',
          top: '-50px',
          right: '-50px',
          width: '300px',
          height: '300px',
          background: 'radial-gradient(circle, rgba(239,68,68,0.1), transparent 70%)',
          display: 'flex',
        }} />

        {/* 브랜드명 */}
        <div style={{
          position: 'absolute',
          top: '32px',
          left: '48px',
          fontSize: '28px',
          fontWeight: 600,
          opacity: 0.9,
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}>
          <OgIcon name="megaphone" color="#f87171" />
          믹스콜 에디터
        </div>

        {/* 메인 콘텐츠 */}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px',
          marginTop: '20px',
        }}>
          {artist && (
            <div style={{
              fontSize: '40px',
              fontWeight: 600,
              opacity: 0.7,
              letterSpacing: '2px',
              display: 'flex',
            }}>
              {artist}
            </div>
          )}

          <div style={{
  fontSize: title.length > 20 ? '60px' : title.length > 15 ? '80px' : '110px',
  fontWeight: 800,
  letterSpacing: '2px',
  color: 'white',
  display: 'flex',
  textAlign: 'center',
  lineHeight: 1.2,
  flexWrap: 'wrap',
  justifyContent: 'center',
  maxWidth: '1000px',
}}>
  {title}
</div>

          {subtitle && (
            <div style={{
              fontSize: '30px',
              opacity: 0.85,
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginTop: '8px',
            }}>
              {tagSubtitle
                ? <OgIcon name="clipboard" color="#60a5fa" />
                : <OgIcon name="bookmark" color="#f87171" />}
              {subtitle}
            </div>
          )}
        </div>

        {/* 하단 URL */}
        <div style={{
          position: 'absolute',
          bottom: '28px',
          fontSize: '22px',
          opacity: 0.3,
          letterSpacing: '1px',
          display: 'flex',
        }}>
          mix-call-editor.vercel.app
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  )
}