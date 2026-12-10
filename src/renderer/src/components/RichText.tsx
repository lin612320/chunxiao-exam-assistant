import { useMemo } from 'react'
import { renderInline, renderRichText } from '@shared/richtext'
import { sanitizeSvg } from '@shared/svg'

type RichTextProps = {
  text: string
  inline?: boolean
  className?: string
}

export function RichText({ text, inline = false, className }: RichTextProps) {
  const html = useMemo(
    () => (inline ? renderInline(text) : renderRichText(text)),
    [text, inline]
  )
  const classes = className ? `rich-text ${className}` : 'rich-text'

  return inline ? (
    <span className={classes} dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <div className={classes} dangerouslySetInnerHTML={{ __html: html }} />
  )
}

export function Figure({ svg, className }: { svg: string | null; className?: string }) {
  const html = useMemo(() => sanitizeSvg(svg), [svg])
  if (!html) return null
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />
}
