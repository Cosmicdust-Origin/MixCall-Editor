import { LyricLine } from '@/types'

// 가사 한 줄의 원문, 히라가나, 발음 (서버/클라이언트 공용)
export default function LyricText({ line }: { line: LyricLine }) {
  return (
    <>
      {(line.jp || line.ko) && (
        <p className="text-gray-900 font-medium text-sm leading-relaxed whitespace-pre-wrap">
          {line.jp || line.ko}
        </p>
      )}
      {line.jp && line.hira && (
        <p className="text-gray-400 text-xs leading-relaxed whitespace-pre-wrap">{line.hira}</p>
      )}
      {line.jp && line.ko && (
        <p className="text-blue-500 text-xs font-medium leading-relaxed whitespace-pre-wrap">{line.ko}</p>
      )}
    </>
  )
}
