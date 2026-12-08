import { Box, Chip, Link as MuiLink, List, ListItem, ListItemText, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import styles from '../../util/chipStyles'
import { getLanguageValue } from '../../util/languageUtils'
import { formatDate } from '../MyTeaching/utils/utils'
import { useMySurveys } from './api'
import { getManagePath } from './paths'

const matchesStatus = (survey, status, now = new Date()) => {
  const opensAt = new Date(survey.opensAt)
  const closesAt = new Date(survey.closesAt)
  if (status === 'upcoming') return now < opensAt
  if (status === 'ended') return closesAt <= now
  return opensAt <= now && now < closesAt
}

const closesWithin = (survey, range) => {
  const closesAt = new Date(survey.closesAt)
  return new Date(range.start) <= closesAt && closesAt <= new Date(range.end)
}

export const useMySurveysWithStatus = (status, yearRange) => {
  const { data, isError } = useMySurveys()
  const surveys = isError
    ? []
    : data?.filter(s => matchesStatus(s, status) && (!yearRange || closesWithin(s, yearRange)))
  return { surveys }
}

const StandaloneSurveyCard = ({ survey }) => {
  const { t, i18n } = useTranslation()

  return (
    <List sx={{ m: 0, p: 0 }}>
      <ListItem>
        <ListItemText
          disableTypography
          primary={
            <>
              <MuiLink component={Link} to={getManagePath(survey)}>
                {getLanguageValue(survey.name, i18n.language)}
              </MuiLink>
              {matchesStatus(survey, 'active') && (
                <Box>
                  <Chip variant="outlined" size="small" label={t('standaloneSurvey:openChip')} sx={styles.shimmering} />
                </Box>
              )}
              <Typography>
                {t('standaloneSurvey:dates', {
                  opensAt: formatDate(survey.opensAt),
                  closesAt: formatDate(survey.closesAt),
                })}
              </Typography>
            </>
          }
          secondary={
            <Typography variant="body2" color="textSecondary" component="span">
              {t('standaloneSurvey:responseCount', { count: survey.responseCount })}
            </Typography>
          }
        />
      </ListItem>
    </List>
  )
}

export default StandaloneSurveyCard
