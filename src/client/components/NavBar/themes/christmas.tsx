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
  left: `${(i * 37 + 11) % 100}%`,
  restingTop: `${(i * 23) % 70}%`,
  size: 13 + ((i * 7) % 8),
  duration: 7 + ((i * 5) % 6),
  delay: -((i * 13) % 12),
  opacity: 0.75 + ((i * 3) % 5) * 0.0625,
  spin: i % 2 ? '180deg' : '-180deg',
}))

const Snowflakes = () =>
  FLAKES.map(({ left, restingTop, size, duration, delay, opacity, spin }, i) => (
    <Box
      key={i}
      component="span"
      sx={{
        position: 'absolute',
        top: 0,
        left,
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
