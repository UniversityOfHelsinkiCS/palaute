import { Typography } from '@mui/material'
import { lightFormat } from 'date-fns'
import { useTranslation } from 'react-i18next'

import { useSummariesLastUpdated } from '../api'

type SummaryLastUpdatedProps = {
  allTime?: boolean
}

/**
 * Tells when the summaries of the selected period, or of any period if allTime, were last updated.
 * Must be used inside SummaryContextProvider.
 */
const SummaryLastUpdated = ({ allTime = false }: SummaryLastUpdatedProps) => {
  const { t } = useTranslation()
  const lastUpdated = useSummariesLastUpdated({ allTime })

  if (!lastUpdated) return null

  return (
    <Typography variant="body2" color="text.secondary" sx={{ width: '100%' }} data-testid="summary-last-updated">
      {t('courseSummary:lastUpdated', { date: lightFormat(new Date(lastUpdated), 'dd.MM.yyyy HH:mm') })}
    </Typography>
  )
}

export default SummaryLastUpdated
