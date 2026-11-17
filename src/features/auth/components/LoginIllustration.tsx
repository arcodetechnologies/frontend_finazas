import { useId } from 'react'
import { Icon } from '../../../shared/ui/Icon'

/** Ilustración decorativa, independiente de los datos y de la sesión. */
export function LoginIllustration() {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="login-illustration" viewBox="0 0 560 340" fill="none" aria-hidden="true">
      <defs>
        <linearGradient
          id={`${id}-back`}
          x1="480"
          y1="10"
          x2="390"
          y2="300"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#73E7AC" stopOpacity=".5" />
          <stop offset="1" stopColor="#108C73" stopOpacity=".05" />
        </linearGradient>
        <linearGradient
          id={`${id}-card`}
          x1="115"
          y1="90"
          x2="465"
          y2="320"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#F1FFF4" />
          <stop offset="1" stopColor="#A6DCC2" />
        </linearGradient>
        <linearGradient
          id={`${id}-top`}
          x1="150"
          y1="50"
          x2="475"
          y2="150"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#84DFB3" />
          <stop offset="1" stopColor="#329B80" />
        </linearGradient>
        <linearGradient
          id={`${id}-bars`}
          x1="245"
          y1="170"
          x2="245"
          y2="280"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#81DBB4" />
          <stop offset="1" stopColor="#33A783" />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop stopColor="#7AF6BA" stopOpacity=".35" />
          <stop offset="1" stopColor="#63E0AC" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-shadow`} x="-40%" y="-40%" width="190%" height="200%">
          <feDropShadow dx="0" dy="18" stdDeviation="13" floodColor="#002F28" floodOpacity=".35" />
        </filter>
      </defs>
      <ellipse cx="295" cy="290" rx="255" ry="48" fill={`url(#${id}-glow)`} />
      <path
        d="M375 20c54-24 145-15 145 57l-18 145c-3 39-42 63-85 43L340 93c-16-35 0-59 35-73Z"
        fill={`url(#${id}-back)`}
        stroke="#96E4BE"
        strokeOpacity=".24"
        strokeWidth="1.5"
      />
      <g transform="translate(115 60) rotate(3 190 125) skewX(-5)" filter={`url(#${id}-shadow)`}>
        <rect
          width="370"
          height="247"
          rx="21"
          fill={`url(#${id}-card)`}
          stroke="#99E2BC"
          strokeWidth="3"
        />
        <path d="M21 1h328c11 0 20 9 20 20v42H1V21C1 10 10 1 21 1Z" fill={`url(#${id}-top)`} />
        <rect x="16" y="13" width="33" height="33" rx="8" fill="#075448" />
        <text
          x="23"
          y="36"
          fill="#F0FFF6"
          fontSize="18"
          fontFamily="system-ui, sans-serif"
          fontWeight="750"
        >
          EF
        </text>
        <rect x="64" y="21" width="98" height="7" rx="3.5" fill="#E4FFF0" />
        <rect x="64" y="34" width="52" height="5" rx="2.5" fill="#D3F8E3" />
        <path d="M40 94v115h155" stroke="#A9D9C2" strokeWidth="1.5" />
        {[0, 1, 2, 3, 4].map((i) => (
          <rect
            key={i}
            x={55 + i * 29}
            y={185 - i * 18}
            width="17"
            height={25 + i * 18}
            rx="8"
            fill={`url(#${id}-bars)`}
          />
        ))}
        <circle cx="40" cy="94" r="2.5" fill="#B4E4CE" />
        <circle cx="40" cy="209" r="4" fill="#73C6A4" />
        {(['briefcase', 'clock', 'coins'] as const).map((name, i) => (
          <g key={name} transform={`translate(218 ${83 + i * 48})`}>
            <rect width="132" height="39" rx="11" fill="#F4FFF6" fillOpacity=".66" />
            <g transform="translate(10 9)" color="#0B725E">
              <Icon name={name} size={22} />
            </g>
            <rect x="45" y="11" width="68" height="6" rx="3" fill="#9CCDB7" fillOpacity=".8" />
            <rect x="45" y="23" width="42" height="5" rx="2.5" fill="#B4DBC8" />
          </g>
        ))}
      </g>
      <g transform="translate(55 185) rotate(7 45 45)" filter={`url(#${id}-shadow)`}>
        <rect width="88" height="88" rx="20" fill="#F0FFF3" stroke="#C6F4D7" strokeWidth="2" />
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={23 + i * 17}
            y={52 - i * 12}
            width="10"
            height={17 + i * 12}
            rx="5"
            fill="#359E7C"
          />
        ))}
      </g>
    </svg>
  )
}
