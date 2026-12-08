import CopyIcon from '@mui/icons-material/FileCopyOutlined'
import { Stack } from '@mui/material'
import { useSnackbar } from 'notistack'
import { useTranslation } from 'react-i18next'

import LinkButton from '../../components/common/LinkButton'
import { NorButton } from '../../components/common/NorButton'
import useGuideLink from '../../hooks/useGuideLink'
import { getPrimaryCourseName } from '../../util/courseIdentifiers'
import { getLanguageValue } from '../../util/languageUtils'
import { useFeedbackTargetContext } from './FeedbackTargetContext'
import { useInterimFeedbackParent } from './tabs/InterimFeedback/useInterimFeedbacks'
import { getCourseUnitSummaryPath, copyLink } from './utils'

const FeedbackTargetLinks = ({ isInterimFeedback = false }) => {
  const { i18n, t } = useTranslation()
  const { enqueueSnackbar } = useSnackbar()

  const { feedbackTarget, organisation, isTeacher, isStudent } = useFeedbackTargetContext()
  const guide = useGuideLink('/guide/teachers', 'links:wikiTeacherHelp')

  const { parentFeedback, isLoading: isParentFeedbackLoading } = useInterimFeedbackParent(
    feedbackTarget.id,
    isInterimFeedback
  )

  const { courseRealisation, userCreated } = feedbackTarget

  const parentCourseName = parentFeedback
    ? getLanguageValue(
        getPrimaryCourseName(parentFeedback?.courseUnit, parentFeedback?.courseRealisation, parentFeedback),
        i18n.language
      )
    : ''

  const testIdPrefix = isInterimFeedback ? 'interim-' : ''

  const coursePageUrl = isTeacher
    ? t('links:courseUnitPage', { courseUnitId: feedbackTarget.courseUnit?.id })
    : t('links:courseUnitPageStudent', { courseUnitId: feedbackTarget.courseUnit?.id })
  const realisationPageUrl = t('links:courseRealisationPage', { sisuId: courseRealisation.id })
  const courseSummaryPath = getCourseUnitSummaryPath(feedbackTarget)
  const showCourseSummaryLink = isTeacher && !userCreated

  const handleCopyLink = () => {
    const link = `https://${window.location.host}/targets/${feedbackTarget.id}/feedback`
    copyLink(link)
    enqueueSnackbar(`${t('feedbackTargetView:linkCopied')}: ${link}`, {
      variant: 'info',
    })
  }

  return (
    <Stack direction="column" spacing={2} sx={{ alignItems: 'baseline' }}>
      {isTeacher && (
        <NorButton
          color="secondary"
          data-testid={`${testIdPrefix}feedback-target-copy-student-link`}
          onClick={handleCopyLink}
          icon={<CopyIcon />}
        >
          {t('feedbackTargetView:copyLink')}
        </NorButton>
      )}
      <Stack direction="column" spacing={1} sx={{ alignItems: 'baseline', '& .MuiButton-root': { textAlign: 'left' } }}>
        {organisation && (
          <LinkButton
            data-testid={`${testIdPrefix}feedback-target-organisation-link`}
            to={`/organisations/${organisation.code}`}
            title={getLanguageValue(organisation.name, i18n.language)}
          />
        )}
        {showCourseSummaryLink && (
          <LinkButton
            data-testid={`${testIdPrefix}feedback-target-course-summary-link`}
            to={courseSummaryPath}
            title={t('feedbackTargetView:courseSummary')}
          />
        )}
        {!userCreated && (
          <LinkButton
            data-testid={`${testIdPrefix}feedback-target-course-page-link`}
            to={coursePageUrl}
            title={t('feedbackTargetView:coursePage')}
            external
          />
        )}
        {!isStudent && !userCreated && (
          <LinkButton
            data-testid={`${testIdPrefix}feedback-target-sisu-page-link`}
            to={realisationPageUrl}
            title={t('feedbackTargetView:courseRealisationPage')}
            external
          />
        )}
        {isInterimFeedback && !isParentFeedbackLoading && (
          <LinkButton
            data-testid={`${testIdPrefix}feedback-target-interim-feedback-parent-link`}
            to={`/targets/${parentFeedback?.id}/interim-feedback`}
            title={parentCourseName}
          />
        )}
        {isTeacher && guide && (
          <LinkButton
            data-testid={`${testIdPrefix}feedback-target-guide-link`}
            to={guide.href}
            title={t('footer:wikiLink')}
            external={!guide.inApp}
          />
        )}
      </Stack>
    </Stack>
  )
}

export default FeedbackTargetLinks
