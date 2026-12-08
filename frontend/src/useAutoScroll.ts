import { useEffect } from 'react'
import type { RefObject } from 'react'
import { useLatest } from './useLatest'
import { usePersistentState } from './usePersistentState'

// Whether the line being sung is kept on screen, as set by the player bar's
// Auto-scroll toggle. One setting for every page that has the toggle.
export function useAutoScroll() {
  return usePersistentState('autoScroll', true)
}

// What holds the lyrics still while auto-scroll is on: a pinned gloss (or a
// touch held on a token, which may pin one), or a selection of tokens, which
// the reader is reading.
export type AutoScrollHold = 'pin' | 'selection' | null

// Scrolls the line being sung, `playingLine`, back on screen inside `boxRef`
// when it moves off it, as little as possible, while `autoScroll` is on and
// the video is `playing`: paused, the page stays where the reader put it.
// While `held`, it doesn't either; unlike `autoScroll` coming back on, the
// hold ending doesn't scroll by itself, only the next line does.
export function useScrollPlayingIntoView(
  boxRef: RefObject<HTMLElement | null>,
  playingLine: number | null,
  autoScroll: boolean,
  playing: boolean,
  held = false,
) {
  // Read rather than depended on, so the hold ending doesn't run the effect.
  const heldRef = useLatest(held)
  useEffect(() => {
    if (!autoScroll || !playing || heldRef.current) return
    // The first element marked playing: where the line starts, even when it
    // wraps or is split into tokens.
    boxRef.current
      ?.querySelector('.playing')
      ?.scrollIntoView({ block: 'nearest' })
  }, [boxRef, playingLine, autoScroll, playing, heldRef])
}
