import { Alert, Box, Switch } from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { switchFocusIndicatorStyle } from '../../../../util/accessibility'

// Not remembered, so that everyone gets the new layout each time
export const useOrderedLayout = () => useState(true)

const ResultsLayoutSwitch = ({ ordered, setOrdered }) => {
  const { t } = useTranslation()

  return (
    <Alert
      data-testid="results-layout-switch"
      severity="info"
      action={
        <Box
          component="label"
          sx={{ display: 'flex', alignItems: 'center', typography: 'body2', whiteSpace: 'nowrap', cursor: 'pointer' }}
        >
          <Box component="span" sx={{ fontWeight: ordered ? 400 : 600 }}>
            {t('feedbackTargetResults:oldLayout')}
          </Box>
          <Switch
            size="small"
            checked={ordered}
            onChange={() => setOrdered(!ordered)}
            inputProps={{ 'aria-label': t('feedbackTargetResults:newLayout') }}
            sx={switchFocusIndicatorStyle}
            disableRipple
          />
          <Box component="span" sx={{ fontWeight: ordered ? 600 : 400 }}>
            {t('feedbackTargetResults:newLayout')}
          </Box>
        </Box>
      }
      sx={{
        mb: 3,
        alignItems: 'center',
        // On narrow screens the switch moves below the message instead of squeezing it
        flexWrap: 'wrap',
        '& .MuiAlert-message': { flex: '1 1 10rem' },
        '& .MuiAlert-action': { pt: 0, mr: 0 },
        '@media print': { display: 'none' },
      }}
    >
      {t('feedbackTargetResults:layoutInfo')}
    </Alert>
  )
}

export default ResultsLayoutSwitch
