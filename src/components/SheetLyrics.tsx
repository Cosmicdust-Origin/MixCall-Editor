import { Block, ReferenceVideo } from '@/types'
import LyricText from '@/components/LyricText'
import SectionLabel from '@/components/SectionLabel'
import { isBlankLyricLine } from '@/lib/lyricLines'
import { SECTION_BADGE_CLASS, getSectionCategory } from '@/lib/sectionLabels'
import { getSectionTime } from '@/lib/sectionTime'
import { groupLyricSections } from '@/lib/sheetSections'
import { getSectionVideoKey, getSheetSectionVideo } from '@/lib/video'

// 가사만 보기: 믹스, 퍼포먼스, 메모, 블록별 영상을 뺀 화면 (서버/클라이언트 공용)
export default function SheetLyrics({ blocks, referenceVideos }: {
  blocks: Block[]
  referenceVideos?: ReferenceVideo[]
}) {
  const sheetVideoKey = getSheetSectionVideo(referenceVideos)?.key ?? null
  const groups = groupLyricSections(blocks)

  if (groups.length === 0) {
    return <p className="text-sm text-gray-400 text-center py-6">가사가 없어요</p>
  }

  return (
    <>
      {groups.map(({ section, lyrics }) => (
        <div key={section?.id ?? 'pre'}>
          {/* 구간 설명(comment)은 믹스 안내로 쓰여서 넘기지 않는다 */}
          {section && (
            <div className="mb-1">
              <SectionLabel
                blockId={section.id}
                label={section.label}
                badgeClass={SECTION_BADGE_CLASS[getSectionCategory(section.label)]}
                time={getSectionTime(section)}
                videoKey={getSectionVideoKey(section, sheetVideoKey)}
              />
            </div>
          )}
          {lyrics.map(({ id, lines }) => (
            <div key={id} className="mb-4">
              {lines.map(line => isBlankLyricLine(line) ? (
                <div key={line.id} aria-hidden="true" className="mb-0.5 text-sm leading-relaxed">&nbsp;</div>
              ) : (
                <div key={line.id} className="mb-0.5"><LyricText line={line} /></div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </>
  )
}
