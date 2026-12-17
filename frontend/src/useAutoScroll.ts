import { useCallback, useEffect } from 'react'
import type { RefObject } from 'react'
import { usePersistentState } from './usePersistentState'

// Whether the line being sung is kept on screen, as set by the player bar's
// Auto-scroll toggle. One setting for every page that has the toggle.
export function useAutoScroll() {
  return usePersistentState('autoScroll', true)
}

// What holds the lyrics still while auto-scroll is on: a pinned gloss or a
// selection of tokens, which the reader is reading.
export type AutoScrollHold = 'pin' | 'selection' | null

// Scrolls the line being sung, `playingLine`, back on screen inside `boxRef`
// when it moves off it, as little as possible, while `autoScroll` is on and
// the video is `playing`: paused, the page stays where the reader put it.
// Nor while `heldRef` holds true, a hold that can end without a render, so
// its end doesn't scroll. Returns a function that scrolls back now.
export function useScrollPlayingIntoView(
  boxRef: RefObject<HTMLElement | null>,
  playingLine: number | null,
  autoScroll: boolean,
  playing: boolean,
  heldRef?: RefObject<boolean>,
) {
  const scrollToPlaying = useCallback(() => {
    // The first element marked playing: where the line starts, even when it
    // wraps or is split into tokens.
    boxRef.current
      ?.querySelector('.playing')
      ?.scrollIntoView({ block: 'nearest' })
  }, [boxRef])
  useEffect(() => {
    if (!autoScroll || !playing || heldRef?.current) return
    scrollToPlaying()
  }, [playingLine, autoScroll, playing, heldRef, scrollToPlaying])
  return scrollToPlaying
}
