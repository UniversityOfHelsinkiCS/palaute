import { Box } from '@mui/material'
import { keyframes } from '@mui/material/styles'

import type { NavBarTheme } from '.'

// Text presentation selector, or some platforms draw a colour emoji that ignores the CSS colour
const SNOWFLAKE = '❄︎'

const fall = keyframes`
  from { transform: translate(0, -1rem) rotate(0deg); }
  to { transform: translate(1.5rem, 6rem) rotate(var(--spin)); }
`

const FLAKES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  restingTop: `${(i * 23) % 70}%`,
  size: 13 + ((i * 7) % 8),
  duration: 7 + ((i * 5) % 6),
  delay: -((i * 13) % 12),
  opacity: 0.75 + ((i * 3) % 5) * 0.0625,
  spin: i % 2 ? '180deg' : '-180deg',
}))

// Every third from the left, so the rest stay evenly spread
const HIDDEN_WHEN_NARROW = new Set(
  FLAKES.map((_, i) => i)
    .sort((a, b) => FLAKES[a].left - FLAKES[b].left)
    .filter((_, rank) => rank % 3 === 2)
)

const Snowflakes = () =>
  FLAKES.map(({ left, restingTop, size, duration, delay, opacity, spin }, i) => (
    <Box
      key={i}
      component="span"
      sx={{
        position: 'absolute',
        top: 0,
        left: `${left}%`,
        ...(HIDDEN_WHEN_NARROW.has(i) && { display: { xs: 'none', md: 'inline' } }),
        fontSize: size,
        lineHeight: 1,
        color: 'white',
        textShadow: '0 0 4px rgba(255, 255, 255, 0.8)',
        opacity,
        '--spin': spin,
        animation: `${fall} ${duration}s linear ${delay}s infinite`,
        '@media (prefers-reduced-motion: reduce)': {
          animation: 'none',
          top: restingTop,
        },
      }}
    >
      {SNOWFLAKE}
    </Box>
  ))

const christmas: NavBarTheme = {
  isActive: () => new Date().getMonth() === 11,
  color: '#B22222',
  Decoration: Snowflakes,
}

export default christmas
