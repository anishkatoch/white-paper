import type { ReactNode } from 'react'

type IconProps = { size?: number; className?: string }

function Base({
  size = 18,
  className,
  children,
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function SunIcon(p: IconProps) {
  return (
    <Base {...p}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.4M12 19.1v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7" />
    </Base>
  )
}

export function MoonIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M20.4 14.1A8.5 8.5 0 1 1 9.9 3.6a7 7 0 0 0 10.5 10.5Z" />
    </Base>
  )
}

export function MenuIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M3.5 6.5h17M3.5 12h17M3.5 17.5h17" />
    </Base>
  )
}

export function CloseIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M5 5l14 14M19 5L5 19" />
    </Base>
  )
}

export function ChevronDownIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M5.5 8.5l6.5 6.5 6.5-6.5" />
    </Base>
  )
}

export function ChevronRightIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M8.5 5.5l6.5 6.5-6.5 6.5" />
    </Base>
  )
}

export function SearchIcon(p: IconProps) {
  return (
    <Base {...p}>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="M20 20l-4.3-4.3" />
    </Base>
  )
}

export function EyeIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </Base>
  )
}

export function EyeOffIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M3 3l18 18" />
      <path d="M10.6 5.7A10 10 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a15 15 0 0 1-3 3.6M6.5 7.9A14.6 14.6 0 0 0 2.5 12S6 18.5 12 18.5a9.8 9.8 0 0 0 3-.47" />
      <path d="M9.9 10.1a2.6 2.6 0 0 0 3.6 3.6" />
    </Base>
  )
}

export function PlayIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M6.5 4.5v15l13-7.5-13-7.5Z" />
    </Base>
  )
}

export function HistoryIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M12 7v5.3l3.8 2.2" />
      <path d="M4.3 9A8.5 8.5 0 1 1 4 14.5" />
      <path d="M2.5 5.5 4 9l3.7-1.1" />
    </Base>
  )
}

export function TrophyIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M7 4.5h10v4.3A5 5 0 0 1 12 14a5 5 0 0 1-5-5.2Z" />
      <path d="M7 5.5H4.3A2.5 2.5 0 0 0 5 10.3M17 5.5h2.7A2.5 2.5 0 0 1 19 10.3M9.7 18.5h4.6M12 14v4.5M9 21.5h6" />
    </Base>
  )
}

export function AlertIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M12 3.5 21.5 20h-19Z" />
      <path d="M12 9.5v4.2" />
      <circle cx="12" cy="17" r="0.15" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function CheckCircleIcon(p: IconProps) {
  return (
    <Base {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.3l2.6 2.6L16.3 9" />
    </Base>
  )
}

export function KeyIcon(p: IconProps) {
  return (
    <Base {...p}>
      <circle cx="8" cy="15.5" r="3.5" />
      <path d="M10.4 13 18 5.4M15.3 8.1l2.3 2.3M18.2 5.2l2.3 2.3" />
    </Base>
  )
}

export function DownloadIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M12 3.5v11.3M7.8 10.8l4.2 4.2 4.2-4.2" />
      <path d="M4.5 16.5v2.3a1.7 1.7 0 0 0 1.7 1.7h11.6a1.7 1.7 0 0 0 1.7-1.7v-2.3" />
    </Base>
  )
}

export function FilterIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M4 5.5h16M7 12h10M10.3 18.5h3.4" />
    </Base>
  )
}

export function ArrowLeftIcon(p: IconProps) {
  return (
    <Base {...p}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Base>
  )
}

export function SpinnerIcon(p: IconProps) {
  return (
    <svg width={p.size ?? 16} height={p.size ?? 16} viewBox="0 0 24 24" className={`spinner ${p.className ?? ''}`} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

export function LogoMark(p: IconProps) {
  const size = p.size ?? 22
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={p.className} aria-hidden="true">
      <rect x="3" y="12" width="4.2" height="9" rx="1.2" fill="currentColor" opacity="0.55" />
      <rect x="9.9" y="6.5" width="4.2" height="14.5" rx="1.2" fill="currentColor" opacity="0.8" />
      <rect x="16.8" y="3" width="4.2" height="18" rx="1.2" fill="currentColor" />
    </svg>
  )
}
