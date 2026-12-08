import { useState } from 'react'
import type { ButtonHTMLAttributes, ReactNode, RefObject } from 'react'
import { PinIconPaths, TapIconPaths } from './icons'
import { PlayIcon } from './LinePlayButton'
import { useHeightProperty } from './useHeightProperty'
import { usePlayerShortcuts, useSeekSeconds } from './usePlayerShortcuts'
import type { PlayerShortcut } from './usePlayerShortcuts'
import { useTransient } from './useTransient'
import { useStickyVideo } from './useStickyVideo'
import type { AutoScrollHold } from './useAutoScroll'
import { YouTubePlayer } from './YouTubePlayer'
import type { YouTubePlayerHandle } from './YouTubePlayer'

// How long a button looks pressed after its key is.
export const PRESS_MS = 150

// The song's player: its video, shown after the page's content or docked to
// the bottom of the screen with the buttons if the sticky video setting is
// on, and a button for each of the player's keys (Space, , and .),
// which looks pressed when its key is. Those move the playhead and nothing
// else, so the page's own buttons, which edit, sit in a row apart from them.
export function PlayerBar({
  playerRef,
  videoId,
  onSeek,
  playing,
  onPlayingChange,
  toggles,
  children,
}: {
  playerRef: RefObject<YouTubePlayerHandle>
  videoId: string
  onSeek?: () => void
  // Whether the video is playing, which the page also follows playback by.
  playing: boolean
  onPlayingChange: (playing: boolean) => void
  // Toggles for the page's behavior, before the Video toggle.
  toggles?: ReactNode
  // The page's own buttons, in a row of their own after the playback ones.
  children?: ReactNode
}) {
  const [seekSeconds] = useSeekSeconds()
  const [stickyVideo, setStickyVideo] = useStickyVideo()
  // Its buttons do nothing until the player is ready.
  const [ready, setReady] = useState(false)
  const [pressed, press] = useTransient<PlayerShortcut>(PRESS_MS)

  usePlayerShortcuts(playerRef, seekSeconds, press)

  // Set on the scroll container, which the page's scroll padding and toast
  // read, so what's scrolled into view stops above what's docked: the whole
  // bar, or just its buttons when the video isn't sticky.
  const [bar, setBar] = useState<HTMLDivElement | null>(null)
  const [controls, setControls] = useState<HTMLDivElement | null>(null)
  useHeightProperty(stickyVideo ? bar : controls, '--player-bar-height')

  return (
    <div
      ref={setBar}
      className={stickyVideo ? 'player-bar sticky' : 'player-bar'}
    >
      <YouTubePlayer
        ref={playerRef}
        videoId={videoId}
        onSeek={onSeek}
        onReadyChange={setReady}
        onPlayingChange={onPlayingChange}
        showVideo
      />
      <div
        ref={setControls}
        className={children ? 'player-controls has-extra' : 'player-controls'}
      >
        <div className="player-transport">
          <KeyButton
            className="seek-button"
            label={`Back ${seekSeconds}s`}
            keyName=","
            pressed={pressed === 'back'}
            disabled={!ready}
            onClick={() => playerRef.current?.seekBy(-seekSeconds)}
          >
            ‹‹ {seekSeconds}s
          </KeyButton>
          <KeyButton
            className="seek-button"
            label={playing ? 'Pause' : 'Play'}
            keyName="Space"
            pressed={pressed === 'play'}
            disabled={!ready}
            onClick={() => playerRef.current?.togglePlay()}
          >
            {playing ? (
              <svg viewBox="0 0 10 10" aria-hidden="true">
                <path d="M2 1h2.5v8H2ZM5.5 1H8v8H5.5Z" />
              </svg>
            ) : (
              <PlayIcon />
            )}
          </KeyButton>
          <KeyButton
            className="seek-button"
            label={`Forward ${seekSeconds}s`}
            keyName="."
            pressed={pressed === 'forward'}
            disabled={!ready}
            onClick={() => playerRef.current?.seekBy(seekSeconds)}
          >
            {seekSeconds}s ››
          </KeyButton>
          {toggles}
          <BarButton
            className="player-video-toggle"
            aria-pressed={stickyVideo}
            onClick={() => setStickyVideo(!stickyVideo)}
          >
            Video
          </BarButton>
        </div>
        {children}
      </div>
    </div>
  )
}

// Switches whether the line being sung is kept on screen. While it's on but
// `hold` keeps the lyrics still, it's dimmed and badged with what holds
// them, and still switches the setting.
export function AutoScrollToggle({
  autoScroll,
  hold = null,
  onChange,
}: {
  autoScroll: boolean
  hold?: AutoScrollHold
  onChange: (autoScroll: boolean) => void
}) {
  const held = autoScroll && hold !== null
  return (
    <BarButton
      className={
        held ? 'player-autoscroll-toggle held' : 'player-autoscroll-toggle'
      }
      aria-pressed={autoScroll}
      title={
        !held
          ? 'Keep the line being sung on screen'
          : hold === 'pin'
            ? 'Paused while a gloss is pinned'
            : 'Paused while words are selected'
      }
      onClick={() => onChange(!autoScroll)}
    >
      Auto-scroll
      {held && (
        <span className="autoscroll-hold-badge" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="12"
            height="12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {hold === 'pin' ? <PinIconPaths /> : <TapIconPaths />}
          </svg>
        </span>
      )}
    </BarButton>
  )
}

// A button in the bar.
function BarButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      // Leaves focus where it was, so Space keeps playing and pausing rather
      // than pressing this again.
      onMouseDown={(e) => e.preventDefault()}
      {...props}
    />
  )
}

// A button doing what the key `keyName` does, showing that key.
export function KeyButton({
  label,
  keyName,
  pressed,
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  keyName: string
  pressed: boolean
}) {
  return (
    <BarButton
      className={
        [className, pressed && 'pressed'].filter(Boolean).join(' ') || undefined
      }
      aria-label={label}
      title={`${label} (${keyName})`}
      {...props}
    >
      {children}
      <kbd>{keyName}</kbd>
    </BarButton>
  )
}
