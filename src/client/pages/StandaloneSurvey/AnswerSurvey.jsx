import { EditOutlined, LiveHelpOutlined, PollOutlined } from '@mui/icons-material'
import { Alert, Box } from '@mui/material'
import { useSnackbar } from 'notistack'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'

import AlertLink from '../../components/common/AlertLink'
import { LoadingProgress } from '../../components/common/LoadingProgress'
import Markdown from '../../components/common/Markdown'
import { NorButton } from '../../components/common/NorButton'
import useAuthorizedUser from '../../hooks/useAuthorizedUser'
import feedbackTargetIsEnded from '../../util/feedbackTargetIsEnded'
import feedbackTargetIsOpen from '../../util/feedbackTargetIsOpen'
import { getLanguageValue } from '../../util/languageUtils'
import { TranslationContextProvider } from '../../util/translationContext'
import { FeedbackTargetTab, FeedbackTargetTabsContainer } from '../FeedbackTarget/FeedbackTargetTabs'
import FormContainer from '../FeedbackTarget/tabs/FeedbackView/FormContainer'
import {
  clearDraft,
  formatDate,
  getDraftKey,
  getInitialValues,
  makeValidate,
} from '../FeedbackTarget/tabs/FeedbackView/utils'
import { toFeedbackData, useAnswerResults, useAnswerSurvey, useDeleteResponse, useSaveResponse } from './api'
import { getAnswerPath, getManagePath, toSlug } from './paths'
import SurveyHeader from './SurveyHeader'
import SurveyResults, { PAGE_MAX_WIDTH } from './SurveyResults'

const isBlank = answer => (Array.isArray(answer) ? answer.length === 0 : !String(answer ?? '').trim())

const AnswerForm = ({ survey, token, basePath }) => {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { enqueueSnackbar } = useSnackbar()
  const saveResponse = useSaveResponse(token)
  const deleteResponse = useDeleteResponse(token)
  const { authorizedUser } = useAuthorizedUser()

  const isOpen = feedbackTargetIsOpen(survey)
  const isEnded = feedbackTargetIsEnded(survey)
  const canAnswer = isOpen
  // Drafts are only kept while the survey can be answered
  const draftKey = canAnswer && authorizedUser ? getDraftKey(authorizedUser.id, `survey:${token}`) : null
  // Without a draftKey the form neither saves nor restores a draft. During a delete this cancels a
  // pending save, and the form shown after the delete starts empty. If the delete fails, the draft is saved again
  const formDraftKey = deleteResponse.isPending ? null : draftKey
  const description = getLanguageValue(survey.description, i18n.language)?.trim()

  const handleError = e => {
    enqueueSnackbar(e?.response?.data?.error ?? t('common:unknownError'), { variant: 'error' })
  }

  const handleSubmit = async values => {
    if (Object.values(values.answers).every(isBlank)) {
      enqueueSnackbar(t('standaloneSurvey:emptyAnswer'), { variant: 'error' })
      return
    }
    try {
      await saveResponse.mutateAsync(toFeedbackData(values.answers))
      if (draftKey) clearDraft(draftKey)
      enqueueSnackbar(t('standaloneSurvey:saved'), { variant: 'success', autoHideDuration: 6000 })
      navigate(`${basePath}/results`)
    } catch (e) {
      handleError(e)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm(t('standaloneSurvey:deleteConfirmation'))) return

    if (draftKey) clearDraft(draftKey)
    try {
      await deleteResponse.mutateAsync()
      enqueueSnackbar(t('standaloneSurvey:deleted'), { variant: 'success' })
    } catch (e) {
      handleError(e)
    }
  }

  return (
    <Box id="feedback-target-tab-content">
      {!isOpen && !isEnded && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t('standaloneSurvey:notOpenYet', {
            opensAt: formatDate(new Date(survey.opensAt)),
            closesAt: formatDate(new Date(survey.closesAt)),
          })}
        </Alert>
      )}

      {isEnded && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t('standaloneSurvey:ended')}{' '}
          <AlertLink component={Link} to={`${basePath}/results`}>
            {t('standaloneSurvey:seeResults')}
          </AlertLink>
        </Alert>
      )}

      <FormContainer
        key={survey.response ? 'edit' : 'new'}
        initialValues={getInitialValues(survey.questions, survey.response)}
        validate={makeValidate(survey.questions)}
        onSubmit={handleSubmit}
        disabled={!canAnswer}
        showSubmitButton
        questions={survey.questions}
        isEdit={Boolean(survey.response)}
        draftKey={formDraftKey}
        intro={
          description && (
            <Box data-cy="standalone-survey-description">
              <Markdown>{description}</Markdown>
            </Box>
          )
        }
      />

      {canAnswer && survey.response && (
        <NorButton color="error" variant="outlined" onClick={handleDelete} sx={{ mt: 2 }}>
          {t('standaloneSurvey:deleteAnswer')}
        </NorButton>
      )}
    </Box>
  )
}

const AnswerSurvey = () => {
  const { t } = useTranslation()
  const { token, slug } = useParams()
  const location = useLocation()
  const { data: survey, isLoading } = useAnswerSurvey(token)
  const results = useAnswerResults(token, survey?.resultsVisible ?? false)

  if (isLoading) return <LoadingProgress />
  if (!survey) return <Alert severity="error">{t('standaloneSurvey:notFound')}</Alert>

  const isOpen = feedbackTargetIsOpen(survey)
  const basePath = getAnswerPath({ name: survey.name, token })

  if (slug !== toSlug(survey.name)) {
    const rest = slug ? location.pathname.split(`/${token}/${slug}`)[1] : ''
    return <Navigate to={`${basePath}${rest}`} replace />
  }

  return (
    <TranslationContextProvider value="standalone">
      <Box sx={{ maxWidth: PAGE_MAX_WIDTH, mx: 'auto' }}>
        <SurveyHeader survey={survey}>
          {survey.id && (
            <Box>
              <NorButton color="secondary" component={Link} to={getManagePath(survey)}>
                {t('standaloneSurvey:manage')}
              </NorButton>
            </Box>
          )}
        </SurveyHeader>

        {survey.resultsVisible && (
          <FeedbackTargetTabsContainer>
            <FeedbackTargetTab
              label={isOpen ? t('standaloneSurvey:editAnswerTab') : t('feedbackTargetView:surveyTab')}
              to={basePath}
              icon={isOpen ? <EditOutlined /> : <LiveHelpOutlined />}
            />
            <FeedbackTargetTab
              label={t('feedbackTargetView:feedbacksTab')}
              to={`${basePath}/results`}
              icon={<PollOutlined />}
            />
          </FeedbackTargetTabsContainer>
        )}

        <Routes>
          <Route path="/" element={<AnswerForm survey={survey} token={token} basePath={basePath} />} />
          <Route
            path="/results"
            element={
              survey.resultsVisible ? (
                <SurveyResults
                  questions={survey.questions}
                  publicQuestionIds={survey.publicQuestionIds}
                  results={results.data}
                  isLoading={results.isLoading}
                  isOpen={isOpen}
                />
              ) : (
                <Navigate to={basePath} replace />
              )
            }
          />
          <Route path="*" element={<Navigate to={basePath} replace />} />
        </Routes>
      </Box>
    </TranslationContextProvider>
  )
}

export default AnswerSurvey
