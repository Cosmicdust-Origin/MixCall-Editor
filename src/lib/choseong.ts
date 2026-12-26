// 초성 검색. 'ㅎㅋㅁ'으로 '하코멜'을, '파치ㅋㄹ'로 '파치카라'를 찾는다
const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'

// 키보드로 이어 치면 합쳐지는 겹자음은 다시 나눠서 찾는다 (ㄱ, ㅅ → ㄳ)
const COMPOUNDS: Record<string, string> = {
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ',
  ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
}

// 예사소리로 쳐도 된소리를 찾는다 (ㅋㄹㅂ → 쿠라뿅)
const PLAIN: Record<string, string> = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ' }

export function hasChoseong(text: string): boolean {
  return /[ㄱ-ㅎ]/.test(text)
}

// 초성만 적힌 말인지. 검색하다 만 말이 태그로 등록되는 것을 막는 데 쓴다
export function isChoseongOnly(text: string): boolean {
  return /^[ㄱ-ㅎ\s]+$/.test(text) && hasChoseong(text)
}

function getInitial(char: string): string | null {
  const index = char.charCodeAt(0) - 0xac00
  return index >= 0 && index < 11172 ? INITIALS[Math.floor(index / 588)] : null
}

function matchesChar(target: string, wanted: string): boolean {
  if (target === wanted) return true
  const initial = getInitial(target)
  return initial !== null && (initial === wanted || PLAIN[initial] === wanted)
}

// 대소문자를 가리지 않는 일부 일치. 초성이 섞인 말은 띄어쓰기도 무시하고 찾는다
export function includesText(text: string, word: string): boolean {
  const target = text.toLocaleLowerCase('ko-KR')
  const wanted = word.toLocaleLowerCase('ko-KR')
  if (target.includes(wanted)) return true
  if (!hasChoseong(wanted)) return false

  const chars = [...target.replace(/\s+/g, '')]
  const pattern = [...wanted.replace(/\s+/g, '').replace(/[ㄱ-ㅎ]/g, c => COMPOUNDS[c] ?? c)]
  return chars.some((_, start) => (
    start + pattern.length <= chars.length && pattern.every((c, i) => matchesChar(chars[start + i], c))
  ))
}
