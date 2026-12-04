import { describe, expect, it } from 'vitest'
import { cutLine } from './cardText'

// 今日 (きょう) is one kanji run whose kana can't be divided by character.
const text = 'あ今日い'
const readings = [{ begin: 1, end: 3, reading: 'きょう' }]

describe('cutLine', () => {
  it('keeps a reading that lies within a slice', () => {
    expect(cutLine(text, readings, [])).toEqual([
      [
        { text: 'あ', reading: null },
        { text: '今日', reading: 'きょう' },
        { text: 'い', reading: null },
      ],
    ])
  })

  it('keeps a straddling reading whole in the slice where it begins', () => {
    const [left, right] = cutLine(text, readings, [2])
    expect(left[1]).toEqual({ text: '今', reading: 'きょう' })
    expect(right[1]).toEqual({ text: '日', reading: null })
  })

  it('shows each reading once across a line cut in several slices', () => {
    const run = [{ begin: 0, end: 5, reading: 'あいうえお' }]
    const slices = cutLine('一二三四五', run, [0, 2, 4])
    expect(slices.length).toBe(4)
    const shown = slices.flat().filter((segment) => segment.reading)
    expect(shown).toEqual([{ text: '一二', reading: 'あいうえお' }])
    expect(slices.map((s) => s.map((g) => g.text).join(''))).toEqual([
      '',
      '一二',
      '三四',
      '五',
    ])
  })
})
