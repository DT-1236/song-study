import type { CardOption } from './api'
import type { FuriganaSegment } from './furigana'

// The code points of `text` from `begin` to `end`, which is how the backend
// counts the offsets of a line.
export function codePointSlice(
  text: string,
  begin: number,
  end?: number,
): string {
  return Array.from(text).slice(begin, end).join('')
}

export function optionText(option: CardOption): string {
  if (option.note !== null) return option.note
  return (option.senses ?? []).map((gloss) => gloss.join(', ')).join(' · ')
}

// A word with its reading, as a card's reveal names it: 辛い（からい）.
export function wordLabel(lookupForm: string, reading: string | null): string {
  return reading ? `${lookupForm}（${reading}）` : lookupForm
}

// The line cut at the sorted code-point offsets `cuts`, as one list of
// furigana segments per slice (`cuts.length + 1` slices, the first starting
// at 0 and the last running to the end). Each reading appears once, whole,
// in the slice where its run begins: a run's kana can't be divided by
// character without misreading compounds like 今日 (きょう). Its other
// slices show the run's text unread.
export function cutLine(
  text: string,
  readings: { begin: number; end: number; reading: string }[],
  cuts: number[],
): FuriganaSegment[][] {
  const chars = Array.from(text)
  const slice = (from: number, to: number) => chars.slice(from, to).join('')
  const bounds = [0, ...cuts, chars.length]
  return bounds.slice(0, -1).map((begin, i) => {
    const stop = bounds[i + 1]
    const segments: FuriganaSegment[] = []
    let at = begin
    for (const r of readings) {
      const from = Math.max(r.begin, begin)
      const to = Math.min(r.end, stop)
      if (from >= to) continue
      segments.push({ text: slice(at, from), reading: null })
      segments.push({
        text: slice(from, to),
        reading: from === r.begin ? r.reading : null,
      })
      at = to
    }
    segments.push({ text: slice(at, stop), reading: null })
    return segments
  })
}
