import { Box } from '@mui/material'
import { createContext, useContext } from 'react'
import { Outlet } from 'react-router-dom'

export const PAGE_WIDTHS = { narrow: 1044, wide: 1472 } as const

export type PageWidth = keyof typeof PAGE_WIDTHS

export const PAGE_GUTTERS = { xs: '0.6rem', sm: '1rem', md: '2rem' }

export const TEXT_MEASURE = '75ch'

const PageWidthContext = createContext<PageWidth>('wide')

export const usePageWidth = () => useContext(PageWidthContext)

// A layout route: every tab of a page shares its width, so that switching tabs doesn't move the page
const PageLayout = ({ width }: { width: PageWidth }) => (
  <PageWidthContext.Provider value={width}>
    <Box sx={{ maxWidth: PAGE_WIDTHS[width], mx: 'auto' }}>
      <Outlet />
    </Box>
  </PageWidthContext.Provider>
)

export default PageLayout
