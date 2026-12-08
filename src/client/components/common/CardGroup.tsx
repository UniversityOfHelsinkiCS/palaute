import type { ReactNode } from 'react'

import { Badge, Box, Paper, Typography, useMediaQuery, useTheme } from '@mui/material'
import { Children, isValidElement } from 'react'
import { useTranslation } from 'react-i18next'

const useColumnCount = () => {
  const theme = useTheme()
  // noSsr reads the media query on the first render, so the layout does not jump
  const lg = useMediaQuery(theme.breakpoints.up('lg'), { noSsr: true })
  const md = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true })
  if (lg) return 3
  return md ? 2 : 1
}

const toColumns = (items: ReactNode[], count: number) =>
  Array.from({ length: count }, (_, column) => items.filter((_, i) => i % count === column))

const CardGroup = ({ title, children }: { title: string; children: ReactNode }) => {
  const { t } = useTranslation()
  const columnCount = useColumnCount()
  const cards = Children.toArray(children)

  if (cards.length === 0) return null

  return (
    <Box
      component="section"
      sx={{
        mt: 8,
        p: 2,
        border: theme => `1px solid ${theme.palette.divider}`,
        borderBottom: 'none',
        position: 'relative',
      }}
    >
      <Typography
        data-testid={`course-unit-group-title-${title}`}
        component="h2"
        variant="h6"
        sx={{
          display: 'flex',
          alignItems: 'center',
          mt: '-1.6em',
          px: '0.5em',
          fontWeight: theme => theme.typography.fontWeightMedium,
          position: 'absolute',
          backgroundColor: theme => theme.palette.background.default,
          zIndex: 1,
        }}
      >
        {title}
        <Badge
          aria-label={`${cards.length} ${t(cards.length === 1 ? 'teacherView:survey' : 'teacherView:surveys')}`}
          badgeContent={cards.length}
          color="primary"
          sx={{ ml: 3, mr: 2 }}
        />
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
          alignItems: 'start',
          gap: 2,
          mt: 2,
        }}
      >
        {toColumns(cards, columnCount).map((column, i) => (
          <Box key={i} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {column.map(card => (
              <Paper key={isValidElement(card) ? card.key : undefined} elevation={1} sx={{ borderRadius: '0.5rem' }}>
                {card}
              </Paper>
            ))}
          </Box>
        ))}
      </Box>
    </Box>
  )
}

export default CardGroup
