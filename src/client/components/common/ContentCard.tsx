import { Card, type CardProps } from '@mui/material'
import { forwardRef } from 'react'

import { mergeSx } from '../../util/sx'

/** A content card, with the same padding on every side: 16px on phones and 24px from sm up */
export const ContentCard = forwardRef<HTMLDivElement, CardProps>(({ sx, ...props }, ref) => (
  <Card
    ref={ref}
    // Only the variable is responsive, so a caller's padding override wins at every width
    sx={mergeSx(
      theme => ({
        '--card-padding': theme.spacing(2),
        [theme.breakpoints.up('sm')]: { '--card-padding': theme.spacing(3) },
        p: 'var(--card-padding)',
        // The padding alone sets the space at the bottom
        '& > :last-child': { mb: 0 },
      }),
      sx
    )}
    {...props}
  />
))

ContentCard.displayName = 'ContentCard'
