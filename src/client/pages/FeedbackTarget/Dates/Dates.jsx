import { Box, Typography, Stack, Chip } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import useFeedbackTargetContinuousFeedbacks from '../../../hooks/useFeedbackTargetContinuousFeedbacks'
import { focusIndicatorStyle } from '../../../util/accessibility'
import { getDateRangeString } from '../../../util/getDateRangeString'
import PercentageCell from '../../CourseSummary/components/PercentageCell'
import { useFeedbackTargetContext } from '../FeedbackTargetContext'
import EditFeedbackTargetDates from './EditFeedbackTarget'

const FeedbackTargetDatesAndCounts = ({ isCourseFeedback, testIdPrefix = '' }) => {
  const { t } = useTranslation()
  const { feedbackTarget, isTeacher, isStudent, isAdmin, isResponsibleTeacher, isOrganisationAdmin } =
    useFeedbackTargetContext()
  const { id, courseRealisation, opensAt, closesAt, userCreated, continuousFeedbackEnabled, summary } = feedbackTarget

  const hookIsEnabled = isStudent || isResponsibleTeacher || isOrganisationAdmin || isAdmin
  const { continuousFeedbacks } = useFeedbackTargetContinuousFeedbacks(feedbackTarget.id, hookIsEnabled)

  const feedbackCount = summary?.data?.feedbackCount ?? 0
  const studentCount = summary?.data?.studentCount ?? 0

  const coursePeriod = getDateRangeString(courseRealisation.startDate, courseRealisation.endDate)
  const feedbackPeriod = getDateRangeString(opensAt, closesAt)

  return (
    <Stack direction="column" spacing={2}>
      <Box
        data-testid={`${testIdPrefix}feedback-target-feedback-dates`}
        sx={{
          display: 'grid',
          gridTemplateColumns: 'auto auto',
          justifyContent: 'start',
          columnGap: '0.75rem',
          rowGap: '0.5rem',
          alignItems: 'center',
        }}
      >
        {!userCreated && (
          <>
            <Typography sx={{ mb: '0.5rem' }}>{t('feedbackTargetView:coursePeriod')}:</Typography>
            <Typography sx={{ mb: '0.5rem' }}>{coursePeriod}</Typography>
          </>
        )}
        <Typography>{t('feedbackTargetView:feedbackPeriod')}:</Typography>
        <Typography>{feedbackPeriod}</Typography>
        {isTeacher && isCourseFeedback && (
          <Box sx={{ gridColumn: 2 }}>
            <EditFeedbackTargetDates />
          </Box>
        )}
        {isStudent && continuousFeedbackEnabled && (
          <>
            <Typography sx={{ mt: '0.5rem' }}>{t('feedbackTargetView:continuousFeedbackTab')}:</Typography>
            <Typography sx={{ mt: '0.5rem' }}>{coursePeriod}</Typography>
          </>
        )}
      </Box>
      {isTeacher && (
        <>
          {continuousFeedbackEnabled && continuousFeedbacks && (
            <Box
              data-testid={`${testIdPrefix}feedback-target-feedback-count`}
              sx={{ display: 'flex', gap: '1rem', alignItems: 'center' }}
            >
              <Typography>{t('feedbackTargetView:continuousFeedbackGiven')}:</Typography>
              <Chip
                clickable
                component={Link}
                to={`/targets/${id}/continuous-feedback`}
                label={continuousFeedbacks.length}
                variant={continuousFeedbacks.length ? 'filled' : 'outlined'}
                color={continuousFeedbacks.length ? 'primary' : 'lightGray'}
                sx={{ paddingLeft: '6px', paddingRight: '6px', ...focusIndicatorStyle() }}
              />
            </Box>
          )}
          <Box
            data-testid={`${testIdPrefix}feedback-target-feedback-count`}
            sx={{ display: 'flex', gap: '1rem', alignItems: 'center' }}
          >
            <Typography>{t('feedbackTargetView:respondents')}:</Typography>
            <PercentageCell
              data-testid={`${testIdPrefix}feedback-target-feedback-count-percentage`}
              label={`${feedbackCount}/${studentCount}`}
              percent={(feedbackCount / studentCount) * 100}
              tooltip={t('common:feedbacksGivenRatio')}
              ariaLabel={`${t('courseSummary:feedbackCount')} / ${t('courseSummary:studentCount')}: ${feedbackCount} / ${studentCount}. ${t('feedbackTargetView:showAnswers')}`}
              linkTo={`/targets/${id}/results`}
            />
          </Box>
        </>
      )}
    </Stack>
  )
}

export default FeedbackTargetDatesAndCounts
