import { useState, type ReactNode } from 'react'
import Icon from '@/components/Icon'
import type { Block, Language, LyricLine } from '@/types'
import { getBlockNote } from '@/lib/blockNote'

const FIELD_CLASS = 'w-full min-w-0 rounded border border-gray-300 bg-white px-2 py-1 text-base sm:text-sm focus:border-gray-500'

function TextField({ label, value, onChange, multiline, compact, textClass = '' }: {
  label: string
  value?: string
  onChange: (value: string) => void
  multiline?: boolean
  compact?: boolean // 줄마다 반복되는 칸은 이름을 빈칸 안내 글로만 보여준다
  textClass?: string
}) {
  const props = {
    value: value ?? '',
    className: `${FIELD_CLASS} ${textClass}`,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
    ...(compact && { 'aria-label': label, placeholder: label }),
  }
  const field = multiline
    ? <textarea {...props} rows={Math.min(6, Math.max(2, (value ?? '').split('\n').length))} />
    : <input {...props} type="text" />
  if (compact) return field
  return (
    <label className="grid min-w-0 gap-0.5 text-xs text-gray-600">
      {label}
      {field}
    </label>
  )
}

interface PreviewEditRow {
  key: string
  fields: ReactNode
}

export default function PreviewBlockFields({ block, language, onChange, onClose }: {
  block: Block
  language: Language
  onChange: (block: Block) => void
  onClose: (row: HTMLElement) => void
}) {
  // 체크 버튼은 지금 고치는 칸 옆에 둔다. 아직 고른 칸이 없으면 맨 위
  const [activeKey, setActiveKey] = useState<string | null>(null)
  // 편집을 시작할 때 내용이 있던 칸은 도중에 모두 지워도 사라지지 않게 한다
  const [initialLines] = useState(() => new Map(block.type === 'lyric' ? block.lines.map(line => [line.id, line]) : []))

  const updateLine = (id: string, field: keyof Omit<LyricLine, 'id'>, value: string) => {
    if (block.type !== 'lyric') return
    onChange({
      ...block,
      lines: block.lines.map(line => line.id === id ? { ...line, [field]: value } : line),
    })
  }

  const rows: PreviewEditRow[] = []
  if (block.type === 'lyric') {
    block.lines.forEach((line, index) => {
      const hasField = (field: 'jp' | 'hira') => Boolean(line[field] || initialLines.get(line.id)?.[field])
      const original = language === 'jp' || hasField('jp')
      rows.push({
        key: line.id,
        fields: (
          <fieldset className="grid min-w-0 gap-1">
            <legend className="sr-only">{index + 1}줄</legend>
            {original && (
              <TextField compact label="일본어 가사" value={line.jp} onChange={value => updateLine(line.id, 'jp', value)} />
            )}
            {hasField('hira') && (
              <TextField compact label="히라가나" value={line.hira} textClass="text-gray-600" onChange={value => updateLine(line.id, 'hira', value)} />
            )}
            <TextField compact label={original ? '한국어 발음' : '한국어 가사'} value={line.ko} textClass={original ? 'text-blue-600' : ''}
              onChange={value => updateLine(line.id, 'ko', value)} />
            {line.mix !== undefined && (
              <TextField compact label="줄 믹스" value={line.mix} textClass="text-red-600" onChange={value => updateLine(line.id, 'mix', value)} multiline />
            )}
          </fieldset>
        ),
      })
    })
  }
  if (block.type === 'interlude') {
    rows.push(
      { key: 'label', fields: <TextField label="구간명" value={block.label} onChange={label => onChange({ ...block, label })} /> },
      { key: 'comment', fields: <TextField label="구간 설명" value={block.comment} onChange={comment => onChange({ ...block, comment })} /> },
    )
  }
  if (block.type === 'mix' || block.type === 'interlude') {
    rows.push({ key: 'text', fields: <TextField label="믹스" value={block.text} onChange={text => onChange({ ...block, text })} multiline /> })
    block.alternatives?.forEach((alternative, index) => rows.push({
      key: alternative.id,
      fields: (
        <TextField label={`대체 믹스 ${index + 1}`} value={alternative.text} multiline
          onChange={text => onChange({
            ...block,
            alternatives: block.alternatives?.map(alt => alt.id === alternative.id ? { ...alt, text } : alt),
          })}
        />
      ),
    }))
  }
  if (block.type === 'performance') {
    rows.push({
      key: 'performance',
      fields: block.performanceType === '기타'
        ? <TextField label="퍼포먼스 이름" value={block.customLabel} onChange={customLabel => onChange({ ...block, customLabel })} />
        : <p className="text-sm text-purple-600">{block.performanceType}</p>,
    })
  }
  rows.push({ key: 'note', fields: <TextField label="주석" value={getBlockNote(block)} onChange={note => onChange({ ...block, note })} multiline /> })

  // 되돌리기로 고치던 줄이 없어지면 맨 위로 돌아간다
  const currentKey = rows.some(row => row.key === activeKey) ? activeKey : rows[0].key

  return (
    <div className="grid gap-2 py-1">
      {rows.map(row => (
        <div key={row.key} data-edit-row={row.key} className="relative min-w-0" onFocus={() => setActiveKey(row.key)}>
          {row.fields}
          {row.key === currentKey && (
            <button
              type="button"
              data-edit-toggle
              // 누르는 순간 입력칸이 먼저 닫히며 화면이 움직이지 않게 한다
              onMouseDown={event => event.preventDefault()}
              onClick={event => onClose(event.currentTarget.parentElement!)}
              aria-label="블록 편집 닫기"
              aria-expanded
              title="편집 닫기"
              className="absolute -right-9 top-0 flex size-8 items-center justify-center rounded border border-gray-200 bg-white"
            >
              <Icon name="check" />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
