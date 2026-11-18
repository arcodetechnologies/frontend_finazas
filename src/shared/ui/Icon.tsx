import type { CSSProperties } from 'react'

const paths = {
  close: 'M6 6l12 12M18 6 6 18',
  power: 'M12 2v10M6 5a9 9 0 1 0 12 0',
  mail: 'M3 5h18v14H3ZM3 5l9 8 9-8',
  lock: 'M6 10h12v11H6ZM8 10V6a4 4 0 0 1 8 0v4M12 14v3',
  coins:
    'M20 6c0 2-4 4-8 4S4 8 4 6s4-4 8-4 8 2 8 4ZM4 6v6c0 2 4 4 8 4s8-2 8-4V6M4 12v6c0 2 4 4 8 4s8-2 8-4v-6',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  hourglass: 'M6 3h12M6 21h12M7 3v4l5 5 5-5V3M7 21v-4l5-5 5 5v4',
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  edit: 'm16 3 5 5M3 21l4-1 14-14-4-4L3 16ZM3 21l1-5',
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M18 8a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  briefcase: 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 7h18v14H3ZM3 12a20 20 0 0 0 18 0M10 13h4',
  wallet: 'M20 8V5H5a2 2 0 0 1 0-4h14M3 3v16a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-2M20 12h-5v5h5',
  incoming: 'M7 7h10v10M17 7 7 17M3 21h18',
  outgoing: 'M7 17V7h10M7 7l10 10M3 21h18',
  arrow: 'M7 17 17 7M7 7h10v10',
  logout: 'M9 21H4V3h5M14 8l5 4-5 4M8 12h11',
  refresh: 'M20 7v5h-5M4 17v-5h5M6.1 6.1a8 8 0 0 1 13.2 3M4.7 14.9a8 8 0 0 0 13.2 3',
  shield: 'M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7ZM8 12l3 3 5-5',
  check: 'm5 12 4 4L19 6',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  eyeOff:
    'M3 3l18 18M10.5 5.1A12 12 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3 3.8M6 6a18 18 0 0 0-4 6s3.5 7 10 7a12 12 0 0 0 5-1M10 10a3 3 0 0 0 4 4',
  chart: 'M4 4v16h17M8 15l4-4 4 2 5-7',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
} as const

export type IconName = keyof typeof paths

export function Icon({
  name,
  size = 20,
  style,
  className,
}: {
  name: IconName
  size?: number
  style?: CSSProperties
  className?: string
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      className={className}
    >
      <path d={paths[name]} />
    </svg>
  )
}
