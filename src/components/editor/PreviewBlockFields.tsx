import type { Block, Language, LyricLine } from '@/types'
import { getBlockNote } from '@/lib/blockNote'

const FIELD_CLASS = 'w-full min-w-0 rounded border border-gray-300 bg-white px-2 py-1 text-base sm:text-sm focus:border-gray-500'

function TextField({ label, value, onChange, multiline }: {
  label: string
  value?: string
  onChange: (value: string) => void
  multiline?: boolean
}) {
  const props = { value: value ?? '', className: FIELD_CLASS, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value) }
  return (
    <label className="grid min-w-0 gap-0.5 text-xs text-gray-600">
      {label}
      {multiline
        ? <textarea {...props} rows={Math.min(6, Math.max(2, (value ?? '').split('\n').length))} />
        : <input {...props} type="text" />}
    </label>
  )
}

export default function PreviewBlockFields({ block, language, onChange }: {
  block: Block
  language: Language
  onChange: (block: Block) => void
}) {
  const updateLine = (id: string, field: keyof Omit<LyricLine, 'id'>, value: string) => {
    if (block.type !== 'lyric') return
    onChange({
      ...block,
      lines: block.lines.map(line => line.id === id ? { ...line, [field]: value } : line),
    })
  }

  return (
    <div className="grid gap-2 py-1">
      {block.type === 'lyric' && block.lines.map((line, index) => (
        <fieldset key={line.id} className="grid min-w-0 gap-1 border-t border-gray-200 pt-1">
          <legend className="pr-1 text-xs text-gray-600">{index + 1}줄</legend>
          {(language === 'jp' || line.jp !== undefined) && (
            <TextField label="일본어 가사" value={line.jp} onChange={value => updateLine(line.id, 'jp', value)} />
          )}
          <TextField label={language === 'jp' || line.jp ? '한국어 발음' : '한국어 가사'} value={line.ko} onChange={value => updateLine(line.id, 'ko', value)} />
          {line.hira !== undefined && (
            <TextField label="히라가나" value={line.hira} onChange={value => updateLine(line.id, 'hira', value)} />
          )}
          {line.mix !== undefined && (
            <TextField label="줄 믹스" value={line.mix} onChange={value => updateLine(line.id, 'mix', value)} multiline />
          )}
        </fieldset>
      ))}
      {block.type === 'interlude' && <>
        <TextField label="구간명" value={block.label} onChange={label => onChange({ ...block, label })} />
        <TextField label="구간 설명" value={block.comment} onChange={comment => onChange({ ...block, comment })} />
      </>}
      {(block.type === 'mix' || block.type === 'interlude') && <>
        <TextField label="믹스" value={block.text} onChange={text => onChange({ ...block, text })} multiline />
        {block.alternatives?.map((alternative, index) => (
          <TextField key={alternative.id} label={`대체 믹스 ${index + 1}`} value={alternative.text} multiline
            onChange={text => onChange({
              ...block,
              alternatives: block.alternatives?.map(alt => alt.id === alternative.id ? { ...alt, text } : alt),
            })}
          />
        ))}
      </>}
      {block.type === 'performance' && (
        block.performanceType === '기타'
          ? <TextField label="퍼포먼스 이름" value={block.customLabel} onChange={customLabel => onChange({ ...block, customLabel })} />
          : <p className="text-sm text-purple-600">{block.performanceType}</p>
      )}
      <TextField label="주석" value={getBlockNote(block)} onChange={note => onChange({ ...block, note })} multiline />
    </div>
  )
}
