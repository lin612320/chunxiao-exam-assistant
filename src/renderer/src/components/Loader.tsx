type LoaderProps = {
  label: string
}

const ORBS = Array.from({ length: 6 }, (_, index) => index)

export function Loader({ label }: LoaderProps) {
  return (
    <div className="flex flex-col items-center gap-3 py-12">
      <div className="ms-orb-loader" role="status" aria-label={label}>
        {ORBS.map((index) => (
          <span key={index} className="ms-orb" style={{ animationDelay: `${index * 0.12}s` }} />
        ))}
      </div>
      <span className="ms-meta">{label}</span>
    </div>
  )
}
