import type { BoxProps, SxProps, Theme } from '@mui/material'
import type { ComponentType } from 'react'

import { Box } from '@mui/material'

import christmas from './christmas'

export type NavBarTheme = {
  // Evaluated once on page load
  isActive: () => boolean
  color: string
  Decoration?: ComponentType
}

// Order is priority
const THEMES: NavBarTheme[] = [christmas]

const { color, Decoration }: Partial<NavBarTheme> = THEMES.find(theme => theme.isActive()) ?? {}

export const navBarSx: SxProps<Theme> = color ? { background: color, boxShadow: `0px 0px 10px 1px ${color}` } : {}

const backdropColor = `color-mix(in srgb, ${color} 80%, transparent)`

// Behind the button so its hover colour covers this too
const labelBackdropSx: SxProps<Theme> = Decoration
  ? {
      position: 'relative',
      '&::before': {
        content: '""',
        position: 'absolute',
        inset: 0,
        zIndex: -1,
        borderRadius: '6px',
        backgroundColor: backdropColor,
        boxShadow: `0 0 10px 4px ${backdropColor}`,
      },
    }
  : {}

export const NavLabel = ({ sx, ...props }: BoxProps) => (
  <Box {...props} sx={[labelBackdropSx, ...(Array.isArray(sx) ? sx : [sx])]} />
)

export const NavBarDecoration = () =>
  Decoration ? (
    <Box
      aria-hidden="true"
      sx={{ position: 'absolute', inset: 0, zIndex: -2, overflow: 'hidden', pointerEvents: 'none' }}
    >
      <Decoration />
    </Box>
  ) : null
