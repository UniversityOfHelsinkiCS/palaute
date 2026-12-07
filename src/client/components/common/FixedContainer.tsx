import type { Theme } from '@mui/material'
import type { ReactNode } from 'react'
import type { IntersectionOptions } from 'react-intersection-observer'

import { Box, Paper } from '@mui/material'
import { useInView } from 'react-intersection-observer'

import { PAGE_GUTTERS, PAGE_WIDTHS, usePageWidth } from './PageLayout'

const styles = {
  floatingWrapper: {
    position: 'fixed',
    width: '100%',
    left: '0px',
    padding: (theme: Theme) => theme.spacing(2, 0),
    zIndex: 999,
  },
}

type FixedContainerProps = {
  children: ReactNode
  intersectionObserverOptions?: IntersectionOptions
}

const FixedContainer = ({ children, intersectionObserverOptions = {} }: FixedContainerProps) => {
  const pageWidth = usePageWidth()
  const { ref, inView } = useInView({
    threshold: 0,
    ...intersectionObserverOptions,
  })

  return (
    <>
      {!inView && (
        <Paper sx={styles.floatingWrapper} elevation={3} square>
          <Box sx={{ px: PAGE_GUTTERS }}>
            <Box sx={{ maxWidth: PAGE_WIDTHS[pageWidth], mx: 'auto' }}>{children}</Box>
          </Box>
        </Paper>
      )}
      <div ref={ref}>{children}</div>
    </>
  )
}

export default FixedContainer
