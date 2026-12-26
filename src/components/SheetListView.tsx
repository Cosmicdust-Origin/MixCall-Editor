import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import AuthButton from '@/components/AuthButton'
import NotificationBell from '@/components/NotificationBell'
import SearchBar from '@/components/SearchBar'
import SheetCard from '@/components/SheetCard'
import Pagination from '@/components/Pagination'
import ShareButton from '@/components/ShareButton'
import { getDevProductionSnapshot } from '@/lib/devProductionSnapshot'
import Icon from '@/components/Icon'
import { SearchMode, buildSearchConditions, getChoseongQuery, matchesSearch, parseSearchMode } from '@/lib/sheetSearch'

const PAGE_SIZE = 20

// 초성이 든 검색: 카드 글자만 가볍게 읽어 서버에서 거르고, 맞는 콜표 id를 최신순으로 돌려준다
async function findIdsByChoseong(where: Prisma.CallSheetWhereInput, choseongQuery: string, mode: SearchMode) {
  const candidates = await prisma.callSheet.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    select: { id: true, artistName: true, songTitle: true, tags: { select: { tag: { select: { name: true } } } } },
  })
  return candidates
    .filter(sheet => matchesSearch({ ...sheet, tags: sheet.tags.map(item => item.tag.name) }, choseongQuery, mode))
    .map(sheet => sheet.id)
}

async function getPublicSheets(query: string | undefined, tags: string[], mode: SearchMode, page: number) {
  const snapshot = await getDevProductionSnapshot()
  if (snapshot) {
    const normalizedTags = (tags ?? []).map(tag => tag.toLocaleLowerCase('ko-KR'))

    const filtered = snapshot.sheets.filter(sheet => {
      const matchesQuery = matchesSearch({
        artistName: sheet.artistName,
        songTitle: sheet.songTitle,
        tags: sheet.tags.map(item => item.tag.name),
      }, query, mode)
      const sheetTags = sheet.tags.map(item => item.tag.name.toLocaleLowerCase('ko-KR'))
      const matchesTags = normalizedTags.every(tag => sheetTags.includes(tag))
      return matchesQuery && matchesTags
    })
    const total = filtered.length
    const effectivePage = Math.min(page, Math.max(1, Math.ceil(total / PAGE_SIZE)))
    return {
      sheets: filtered.slice((effectivePage - 1) * PAGE_SIZE, effectivePage * PAGE_SIZE),
      total,
      page: effectivePage,
    }
  }

  try {
    const where = {
      isPublic: true,
      AND: [
        ...buildSearchConditions(query, mode),
        // 골라 둔 태그는 이름이 정확히 같아야 하고, 여러 개면 모두 가진 콜표만
        ...tags.map(t => ({
          tags: { some: { tag: { name: { equals: t, mode: 'insensitive' as const } } } }
        })),
      ],
    }
    const choseongQuery = getChoseongQuery(query)
    const matchedIds = choseongQuery ? await findIdsByChoseong(where, choseongQuery, mode) : null
    const total = matchedIds ? matchedIds.length : await prisma.callSheet.count({ where })
    // 요청한 페이지가 범위를 넘으면 마지막 페이지로 보정
    const effectivePage = Math.min(page, Math.max(1, Math.ceil(total / PAGE_SIZE)))
    const sheets = await prisma.callSheet.findMany({
      where: matchedIds ? { ...where, id: { in: matchedIds } } : where,
      orderBy: { updatedAt: 'desc' },
      skip: (effectivePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      // 카드에 쓰는 값만 고른다. 가사(blocks)까지 읽으면 그대로 브라우저로 내려간다
      select: {
        id: true,
        userId: true,
        artistName: true,
        songTitle: true,
        songLang: true,
        updatedAt: true,
        user: { select: { nickname: true } },
        _count: { select: { likes: true, comments: true } },
        tags: { select: { tag: { select: { id: true, name: true } } } },
      },
    })
    return { sheets, total, page: effectivePage }
  } catch {
    return { sheets: [], total: 0, page: 1 }
  }
}

// 공개 콜표 목록 화면. 메인(/)과 태그 짧은 주소(/t/코드)가 함께 쓴다
export default async function SheetListView({ q: rawQuery, tags, mode: rawMode, pageParam, tagPath }: {
  q?: string
  tags: string[]
  mode?: string
  pageParam?: string | string[]
  tagPath?: string // 태그 하나만 보는 짧은 주소로 열었을 때의 경로
}) {
  const q = rawQuery?.trim() || undefined
  const mode = tags.length > 0 ? 'tag' : parseSearchMode(rawMode)
  const parsedPage = parseInt((Array.isArray(pageParam) ? pageParam[0] : pageParam) ?? '', 10)
  const requestedPage = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage
  const { sheets, total, page } = await getPublicSheets(q, tags, mode, requestedPage)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const tagLabel = tags.map(t => `#${t}`).join(' ')

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 shadow-sm px-3 sm:px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          {/* 로고: 검색·태그·페이지를 모두 풀고 메인 첫 화면으로 */}
          <Link href="/" className="block min-w-0 hover:opacity-80 transition-opacity">
            <h1 className="flex items-center gap-1 text-red-500 font-black text-base sm:text-xl break-keep">
              <Icon name="megaphone" />
              <span>믹스콜 에디터</span>
            </h1>
            <p className="text-xs text-gray-400 mt-0.5 break-keep">아이돌 공연 콜/믹스 표 제작 도구</p>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <NotificationBell />
            <AuthButton />
            <Link href="/editor"
  className="inline-flex items-center justify-center gap-1 w-[5.5rem] sm:w-auto text-xs sm:text-sm px-2 sm:px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors break-keep text-center">
  <Icon name="pencil" />
  <span>콜/믹스 표 만들기</span>
</Link>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        <SearchBar key={[q ?? '', mode, ...tags].join('\u0000')} defaultValue={q} defaultMode={mode} defaultTags={tags} />

        <div className="mb-6">
          <div className="flex items-start justify-between gap-3 mb-3">
            <h2 className="font-bold text-gray-800 min-w-0 break-words">
              {q
                ? `${tagLabel ? `${tagLabel} ` : ''}"${q}" ${mode === 'tag' ? '태그 ' : ''}검색 결과`
                : tagLabel ? `${tagLabel} 콜/믹스 표` : <><Icon name="clipboard" className="mr-1" />등록된 콜/믹스 표</>}
              <span className="text-sm font-normal text-gray-400 ml-2">{total}개</span>
            </h2>
            {tagPath && <div className="shrink-0"><ShareButton path={tagPath} /></div>}
          </div>

          {sheets.length === 0 && (q || tags.length > 0) ? (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
              <p className="text-gray-500 text-sm">검색 결과가 없어요</p>
              <p className="text-gray-400 text-xs mt-1">단어를 줄이거나 일부만 입력해 보세요</p>
            </div>
          ) : sheets.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
              <p className="text-4xl mb-3"><Icon name="note" /></p>
              <p className="text-gray-400 text-sm">아직 등록된 콜/믹스 표가 없어요</p>
              <p className="text-gray-300 text-xs mt-1">첫 번째 콜/믹스 표를 만들어보세요!</p>
              <Link href="/editor"
                className="inline-block mt-4 text-sm px-4 py-2 rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors">
                콜/믹스 표 만들기
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {sheets.map(sheet => (
                <SheetCard key={sheet.id} sheet={sheet} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <Pagination page={page} totalPages={totalPages} query={q} tags={tags} mode={q && mode !== 'all' ? mode : undefined} tagPath={tagPath} />
          )}
        </div>

        <div className="bg-red-50 border border-red-100 rounded-xl p-5 text-center mb-6">
          <p className="text-gray-600 text-sm mb-3">직접 콜/믹스 표를 만들고 싶다면?</p>
          <Link href="/editor"
            className="inline-flex items-center justify-center gap-1 text-sm px-6 py-2.5 rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors font-medium">
            <Icon name="pencil" inherit />믹스콜 에디터 바로가기
          </Link>
        </div>

        <p className="text-center text-xs text-gray-300">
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
