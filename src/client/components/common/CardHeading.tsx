import type { ElementType, ReactNode } from 'react'

import { Box, Typography, type TypographyProps } from '@mui/material'

import { mergeSx } from '../../util/sx'

type CardHeadingProps = TypographyProps & {
  actions?: ReactNode
  component?: ElementType
}

/** A card's heading, with actions such as buttons on its right */
export const CardHeading = ({
  children,
  actions,
  variant = 'h6',
  component = 'h3',
  sx,
  ...props
}: CardHeadingProps) => {
  const heading = (
    <Typography
      component={component}
      variant={variant}
      // The space above the letters would add to the card's padding when the heading is at its top
      sx={mergeSx({ textBox: 'trim-start cap alphabetic', mb: actions ? 0 : 3 }, sx)}
      {...props}
    >
      {children}
    </Typography>
  )

  if (!actions) return heading

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        columnGap: 2,
        rowGap: 1,
        mb: 3,
      }}
    >
      {heading}
      {actions}
    </Box>
  )
}
