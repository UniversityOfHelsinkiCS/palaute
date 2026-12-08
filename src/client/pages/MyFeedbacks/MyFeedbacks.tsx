import { Typography, Alert, Box } from '@mui/material'
import qs from 'qs'
import { useMemo, Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

import { LoadingProgress } from '../../components/common/LoadingProgress'
import { StatusTabs, StatusTab } from '../../components/common/StatusTabs'
import Title from '../../components/common/Title'
import useFeedbackTargetsForStudent from '../../hooks/useFeedbackTargetsForStudent'
import CourseRealisationItem from './CourseRealisationItem'
import {
  filterFeedbackTargets,
  getCourseRealisationsWithFeedbackTargets,
  getTargetsForStatus,
  sortCourseRealisations,
} from './utils'

const MyFeedbacks = () => {
  const location = useLocation()

  const { status: rawStatus } = qs.parse(location.search, {
    ignoreQueryPrefix: true,
  })
  const status = typeof rawStatus === 'string' ? rawStatus : 'waiting'

  const { t } = useTranslation()
  const { feedbackTargets, isLoading } = useFeedbackTargetsForStudent()

  const filteredFeedbackTargets = useMemo(() => filterFeedbackTargets(feedbackTargets), [feedbackTargets])

  const sortedCourseRealisations = useMemo(
    () =>
      sortCourseRealisations(
        getCourseRealisationsWithFeedbackTargets(getTargetsForStatus(filteredFeedbackTargets, status))
      ),
    [filteredFeedbackTargets, status]
  )

  const showNoFeedbackAlert = !isLoading && sortedCourseRealisations.length === 0
  const counts = {
    ongoing: filteredFeedbackTargets.ongoing.length,
    waiting: filteredFeedbackTargets.waiting.length,
    given: filteredFeedbackTargets.given.length,
    ended: filteredFeedbackTargets.ended.length,
  }

  const tabOrder: string[] = ['waiting', 'given', 'ended']
  if (counts.ongoing && !tabOrder.includes('ongoing')) tabOrder.unshift('ongoing')

  const getPageTitle = () => {
    const baseTitle = t('userFeedbacks:mainHeading')

    switch (status) {
      case 'ongoing':
        return `${t('userFeedbacks:continuousFeedbackTab')} | ${baseTitle}`
      case 'waiting':
        return `${t('userFeedbacks:waitingForFeedbackTab')} | ${baseTitle}`
      case 'given':
        return `${t('userFeedbacks:feedbackGivenTab')} | ${baseTitle}`
      case 'ended':
        return `${t('userFeedbacks:feedbackClosedTab')} | ${baseTitle}`
      default:
        return baseTitle
    }
  }

  return (
    <>
      <Title>{getPageTitle()}</Title>
      <Typography id="my-feedbacks-title" variant="h4" component="h1">
        {t('userFeedbacks:mainHeading')}
      </Typography>

      <StatusTabs aria-labelledby="my-feedbacks-title" status={status} tabOrder={tabOrder}>
        {counts.ongoing > 0 && (
          <StatusTab
            data-testid="my-feedbacks-continuous-tab"
            label={t('userFeedbacks:continuousFeedbackTab')}
            countLabel={t(
              counts.ongoing === 1 ? 'userFeedbacks:ongoingBadgeLabelOne' : 'userFeedbacks:ongoingBadgeLabelMany',
              { count: counts.ongoing }
            )}
            status="ongoing"
            count={counts.ongoing}
            badgeColor="primary"
          />
        )}
        <StatusTab
          data-testid="my-feedbacks-waiting-tab"
          label={t('userFeedbacks:waitingForFeedbackTab')}
          countLabel={t(
            counts.waiting === 1 ? 'userFeedbacks:waitingBadgeLabelOne' : 'userFeedbacks:waitingBadgeLabelMany',
            { count: counts.waiting }
          )}
          status="waiting"
          count={counts.waiting}
          badgeColor="primary"
        />
        <StatusTab data-testid="my-feedbacks-given-tab" label={t('userFeedbacks:feedbackGivenTab')} status="given" />
        <StatusTab data-testid="my-feedbacks-closed-tab" label={t('userFeedbacks:feedbackClosedTab')} status="ended" />
      </StatusTabs>

      <Box role="tabpanel" id={`tabpanel-${status}`} aria-labelledby={`tab-${status}`}>
        {isLoading && <LoadingProgress />}

        {showNoFeedbackAlert && sortedCourseRealisations.length === 0 && (
          <Alert data-testid="my-feedbacks-no-feedbacks" severity="info">
            {t('userFeedbacks:noFeedback')}
          </Alert>
        )}

        {sortedCourseRealisations.map(courseRealisation => (
          <Fragment key={courseRealisation.id}>
            <CourseRealisationItem courseRealisation={courseRealisation} />
          </Fragment>
        ))}
      </Box>
    </>
  )
}

export default MyFeedbacks
