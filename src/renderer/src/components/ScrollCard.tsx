type ScrollCardProps = {
  seal: string
  title: string
  note: string
  count: string
  delay: number
  onOpen: () => void
}

export function ScrollCard({ seal, title, note, count, delay, onOpen }: ScrollCardProps) {
  return (
    <button
      className="scroll"
      style={{ '--float-delay': `${delay}s` } as React.CSSProperties}
      onClick={onOpen}
    >
      <span className="scroll-rod" />
      <span className="scroll-paper">
        <span className="seal">{seal}</span>
        <span className="scroll-title">{title}</span>
        <span className="scroll-note">{note}</span>
        <span className="scroll-count">{count}</span>
      </span>
      <span className="scroll-rod" />
    </button>
  )
}
