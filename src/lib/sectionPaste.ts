import type { Block, InterludeBlock, LyricBlock } from '@/types'
import { createLyricLine, isBlankLyricLine, parseJapaneseKoreanPaste, trimBlankLyricLines, type PasteMode } from './lyricLines'
import { getSectionCategory } from './sectionLabels'
import { parseTimeInput } from './sectionTime'

const LEADING_TIME = /^(?:\(((?:\d{1,2}:)?\d{1,3}:\d{2})\)|((?:\d{1,2}:)?\d{1,3}:\d{2}))(?:\s+|$)/
const TRAILING_TIME = /(?:\(((?:\d{1,2}:)?\d{1,3}:\d{2})\)|(?:^|\s+)((?:\d{1,2}:)?\d{1,3}:\d{2}))$/

function readHeading(line: string): Omit<InterludeBlock, 'id' | 'type'> | null {
  const match = /^\s*\[([^\[\]]+)\](.*)$/.exec(line)
  if (!match) return null

  let label = match[1].trim()
  let comment = match[2].trim()
  const labelTime = TRAILING_TIME.exec(label)
  const commentTime = LEADING_TIME.exec(comment) ?? TRAILING_TIME.exec(comment)
  let time = labelTime ? parseTimeInput(labelTime[1] ?? labelTime[2]) : null
  if (labelTime && time !== null) label = label.slice(0, labelTime.index).trim()
  if (!label || getSectionCategory(label) === 'other') return null

  if (time === null && commentTime) {
    time = parseTimeInput(commentTime[1] ?? commentTime[2])
    if (time !== null) {
      comment = (comment.slice(0, commentTime.index) + comment.slice(commentTime.index + commentTime[0].length)).trim()
    }
  }

  return { label, ...(comment && { comment }), ...(time !== null && { time }) }
}

export function parseSectionPaste(lines: string[], field: 'jp' | 'ko', mode: PasteMode): Block[] | null {
  const headings = lines.map(readHeading)
  if (!headings.some(Boolean)) return null

  const blocks: Block[] = []
  let lyrics: string[] = []
  const flushLyrics = () => {
    const parsed = trimBlankLyricLines(parseJapaneseKoreanPaste(lyrics, field, mode))
    if (parsed.length) blocks.push({ id: crypto.randomUUID(), type: 'lyric', lines: parsed })
    lyrics = []
  }

  lines.forEach((line, index) => {
    const heading = headings[index]
    if (!heading) {
      lyrics.push(line)
      return
    }
    flushLyrics()
    blocks.push({ id: crypto.randomUUID(), type: 'interlude', ...heading })
  })
  flushLyrics()
  return blocks
}

export function insertSectionPaste(block: LyricBlock, lineIndex: number, field: 'jp' | 'ko', start: number, end: number, pasted: Block[]): Block[] {
  const line = block.lines[lineIndex]
  const value = line[field] ?? ''
  const prefix = value.slice(0, start)
  const suffix = value.slice(end)
  const before = block.lines.slice(0, lineIndex)
  const after = block.lines.slice(lineIndex + 1)
  const leadingLine = { ...line, [field]: prefix }

  if (prefix || (!suffix && !isBlankLyricLine(leadingLine))) before.push(leadingLine)
  if (suffix) after.unshift(prefix ? createLyricLine({ [field]: suffix }) : { ...line, [field]: suffix })

  const result = [...pasted]
  if (before.length) {
    const first = result[0]
    if (first.type === 'lyric') result[0] = { ...first, lines: [...before, ...first.lines] }
    else result.unshift({ id: crypto.randomUUID(), type: 'lyric', lines: before })
  }
  if (after.length) {
    const lastIndex = result.length - 1
    const last = result[lastIndex]
    if (last.type === 'lyric') result[lastIndex] = { ...last, lines: [...last.lines, ...after] }
    else result.push({ id: crypto.randomUUID(), type: 'lyric', lines: after })
  }

  const originalIndex = result.findIndex(item => item.type === 'lyric')
  const original = result[originalIndex]
  if (original?.type === 'lyric') result[originalIndex] = { ...block, lines: original.lines }
  else if (block.note || block.referenceUrl) result.push({ ...block, lines: [createLyricLine({})] })
  return result
}
