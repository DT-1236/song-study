// SVG paths for icons drawn on a 24×24 viewBox with a 2px round stroke and
// no fill. The caller supplies the <svg> element.

export function PinIconPaths() {
  return (
    <>
      <path d="M12 17v5" />
      <path d="M9 3h6l-1 7 3 3v2H7v-2l3-3z" />
    </>
  )
}

// A hand that points to tap or click, as the cursor over a link does.
export function TapIconPaths() {
  return (
    <>
      <path d="M8 15.5V4.5a2 2 0 0 1 4 0V10a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1.5a5.5 5.5 0 0 1-4-1.7l-3.3-3.5a1.7 1.7 0 0 1 2.5-2.3L8 15.5" />
      <path d="M12 10v2" />
      <path d="M16 11v1.5" />
    </>
  )
}
