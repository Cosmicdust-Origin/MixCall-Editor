import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import { Block, ReferenceVideo } from '@/types'
import Link from 'next/link'
import ShareButton from '@/components/ShareButton'
import type { Metadata } from 'next'
import Comments from '@/components/Comments'
import LikeButton from '@/components/LikeButton'
import NotificationBell from '@/components/NotificationBell'
import BookmarkButton from '@/components/BookmarkButton'
import ReferencePlayer from '@/components/ReferencePlayer'
import SheetTagEditor from '@/components/SheetTagEditor'
import SheetEditLink from '@/components/SheetEditLink'
import SheetBlocks from '@/components/SheetBlocks'
import { parseSheetView } from '@/lib/sheetSections'
import { getDevProductionSheet } from '@/lib/devProductionSnapshot'
import Icon from '@/components/Icon'

const VIEW_OPTIONS = [
  { view: 'full', label: '전체' },
  { view: 'mix', label: '믹스만' },
  { view: 'sections', label: '구간만' },
  { view: 'side', label: '나란히' },
] as const

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const devSheet = await getDevProductionSheet(id)
  const sheet = devSheet ?? await prisma.callSheet.findUnique({
      where: { id },
      include: { user: { select: { nickname: true } } },
    })

  if (!sheet || !sheet.isPublic) return {}

  const songTitle = sheet.songTitle || '콜표'
  const artistName = sheet.artistName || ''
  const author = sheet.user.nickname
  const displayTitle = [artistName, songTitle].filter(Boolean).join(' - ')
  const description = author ? `${displayTitle} | by ${author}` : displayTitle

  return {
    title: `${displayTitle} | 믹스콜 에디터`,
    description,
    openGraph: {
      title: `${displayTitle} | 믹스콜 에디터`,
      description,
      url: `https://mix-call-editor.vercel.app/sheet/${id}`,
      images: [
        {
          url: `https://mix-call-editor.vercel.app/api/og?title=${encodeURIComponent(songTitle)}&artist=${encodeURIComponent(artistName)}&author=${encodeURIComponent(author || '')}`,
          width: 1200,
          height: 630,
        }
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${displayTitle} | 믹스콜 에디터`,
      description,
      images: [`https://mix-call-editor.vercel.app/api/og?title=${encodeURIComponent(songTitle)}&artist=${encodeURIComponent(artistName)}&author=${encodeURIComponent(author || '')}`],
    },
  }
}

export default async function SheetPage({ params, searchParams }: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ view?: string | string[] }>
}) {
  const { id } = await params
  const view = parseSheetView((await searchParams).view)
  const devSheet = await getDevProductionSheet(id)
  const sheet = devSheet ?? await prisma.callSheet.findUnique({
      where: { id },
      include: { user: { select: { nickname: true } }, tags: { include: { tag: true } } },
    })
  const isDevSnapshot = Boolean(devSheet)

  if (!sheet || !sheet.isPublic) notFound()

  const blocks = sheet.blocks as unknown as Block[]
  const referenceVideos = (Array.isArray(sheet.referenceVideos) ? sheet.referenceVideos : []) as unknown as ReferenceVideo[]
  const tags = sheet.tags.map(t => t.tag.name)
  const songLang = sheet.songLang === 'ko' || sheet.songLang === 'jp' ? sheet.songLang : null

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 shadow-sm px-4 py-3">
        {/* 좁은 화면: 첫 줄에 로고, 알림, 만들기. 둘째 줄에 이 콜표에 대한 버튼 */}
        <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-2 whitespace-nowrap">
          <Link href="/" className="inline-flex items-center gap-1 text-red-500 font-black text-lg"><Icon name="megaphone" />믹스콜 에디터</Link>
          <div className="order-last sm:order-none w-full sm:w-auto sm:ml-auto flex items-center justify-end gap-2">
            {isDevSnapshot ? (
              <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-500">
                운영 데이터 복사본
              </span>
            ) : (
              <>
                <LikeButton sheetId={id} />
                <BookmarkButton sheetId={id} />
                <ShareButton path={`/sheet/${id}`} />
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!isDevSnapshot && <NotificationBell />}
            <Link href="/editor"
              className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors">
              <Icon name="pencil" />내 콜표 만들기
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-3 sm:px-4 py-6">
        <div className="mb-4">
          {sheet.artistName && <p className="text-gray-400 text-sm">{sheet.artistName}</p>}
          <div className="flex items-start gap-2">
            <div className="flex flex-1 min-w-0 items-center gap-2">
              <h2 className="min-w-0 break-words text-gray-900 font-bold text-2xl">{sheet.songTitle || '제목 없음'}</h2>
              {songLang && (
                <span className={`shrink-0 text-xs px-1.5 py-0.5 rounded border font-medium ${
                  songLang === 'ko'
                    ? 'border-blue-200 text-blue-400'
                    : 'border-red-200 text-red-400'
                }`}>
                  {songLang === 'ko' ? '한국 곡' : '일본 곡'}
                </span>
              )}
            </div>
            {!isDevSnapshot && <SheetEditLink sheetId={id} ownerId={sheet.userId} />}
          </div>
          <p className="text-xs text-gray-300 mt-1">
            {new Date(sheet.updatedAt).toLocaleDateString('ko-KR')} 업데이트
          </p>
          {sheet.user.nickname && (
            <p className="text-xs text-gray-400 mt-0.5">by {sheet.user.nickname}</p>
          )}
          {isDevSnapshot ? (
            tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags.map(tag => (
                  <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                    #{tag}
                  </span>
                ))}
              </div>
            )
          ) : (
            <SheetTagEditor sheetId={id} initialTags={tags} ownerId={sheet.userId} />
          )}
        </div>

        {/* 곡 전체 참고영상 */}
        <ReferencePlayer videos={referenceVideos} />

        {/* 보기 전환 */}
        <div className="flex justify-end mb-2">
          <div className="flex rounded-lg border border-gray-200 overflow-hidden bg-white">
            {VIEW_OPTIONS.map(opt => (
              <Link
                key={opt.view}
                href={opt.view === 'full' ? `/sheet/${id}` : `/sheet/${id}?view=${opt.view}`}
                replace
                scroll={false}
                aria-current={view === opt.view ? 'page' : undefined}
                className={`text-xs px-3 py-1.5 transition-colors whitespace-nowrap ${
                  view === opt.view ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                {opt.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl px-3 py-5 sm:p-6 shadow border border-gray-100 font-sans">
          <SheetBlocks blocks={blocks} referenceVideos={referenceVideos} view={view} />
        </div>

        {isDevSnapshot ? (
          <p className="text-center text-xs text-blue-400 mt-6">
            운영 공개 데이터를 읽기 전용으로 복사한 개발용 화면입니다.
          </p>
        ) : (
          <Comments sheetId={id} />
        )}
        <p className="text-center text-xs text-gray-300 mt-6">
          이 에디터의 믹스 DB는{' '}
          <a href="https://twitter.com/K_LIVEIDOL_INFO" target="_blank" rel="noopener noreferrer"
            className="text-gray-400 hover:text-gray-600 underline">
            라이도 인포 (@K_LIVEIDOL_INFO)
          </a>
          {' '}와의 협력으로 만들어졌습니다.
        </p>
      </main>
    </div>
  )
}
