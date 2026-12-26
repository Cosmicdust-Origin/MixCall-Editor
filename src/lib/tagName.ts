// 화면에서 #을 붙여 보여주므로 이름에는 넣지 않는다. 직접 '#태그'라고 쳐도 '태그'로 저장한다
export function cleanTagName(name: string): string {
  return name.replace(/^[\s#＃]+/, '').trimEnd()
}

// 정리한 뒤 비었거나 겹치는 이름은 뺀다
export function cleanTagNames(names: string[]): string[] {
  return [...new Set(names.map(cleanTagName).filter(Boolean))]
}
