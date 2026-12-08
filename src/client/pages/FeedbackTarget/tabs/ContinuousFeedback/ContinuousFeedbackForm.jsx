import { Box, Typography, Alert } from '@mui/material'
import { Form, Formik } from 'formik'
import { useSnackbar } from 'notistack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'

import FormikTextField from '../../../../components/common/FormikTextField'
import { NorButton } from '../../../../components/common/NorButton'
import useAuthorizedUser from '../../../../hooks/useAuthorizedUser'
import { FEEDBACK_HIDDEN_STUDENT_COUNT } from '../../../../util/common'
import queryClient from '../../../../util/queryClient'
import { useFeedbackTargetContext } from '../../FeedbackTargetContext'
import { ConsentCheckbox } from '../FeedbackView/ConsentCheckbox'
import { clearDraft, getDraftKey } from '../FeedbackView/utils'
import DraftSaver, { loadFeedbackDraft } from './DraftSaver'
import { saveContinuousFeedback } from './utils'

const styles = {
  description: {
    width: '80%',
    marginTop: 2.5,
    marginBottom: 2,
  },
  button: {
    width: 'fit-content',
  },
  container: {
    display: 'flex',
    flexDirection: 'column',
  },
}

const ContinuousFeedbackForm = ({ fewEnrolled, onSubmitted, inputRef }) => {
  const { t } = useTranslation()
  const { enqueueSnackbar } = useSnackbar()
  const { feedbackTarget } = useFeedbackTargetContext()
  const { authorizedUser } = useAuthorizedUser()

  const { id } = useParams()
  const preamble = feedbackTarget?.continuousFeedbackPreamble?.trim()

  const draftKey = authorizedUser ? getDraftKey(authorizedUser.id, `continuous:${id}`) : null
  // Read once when the form mounts: Formik only uses initialValues on its first render
  const [initialFeedback] = useState(() => loadFeedbackDraft(draftKey) ?? '')

  const handleSubmit = async (values, { resetForm }) => {
    try {
      const newFeedback = await saveContinuousFeedback(values, id)
      resetForm({ values: { feedback: '', activateSubmit: false } })
      if (draftKey) clearDraft(draftKey)
      // Clearing the form disables the submit button, so focus moves to the saved feedback instead of dropping to the page
      onSubmitted?.(newFeedback.id)
      queryClient.invalidateQueries(['feedbackTargetContinuousFeedbacks'])
      enqueueSnackbar(t('norppaFeedback:successAlert'), {
        variant: 'success',
        autoHideDuration: 6000,
      })
    } catch {
      enqueueSnackbar(t('common:unknownError'), { variant: 'error' })
    }
  }

  const smallCourseInfo = fewEnrolled
    ? `\n\n${t('userFeedbacks:attention')} ${t('userFeedbacks:smallCourseWarning', { count: FEEDBACK_HIDDEN_STUDENT_COUNT })}`
    : ''

  return (
    <Box mb={2}>
      <Box sx={{ mb: 2 }} data-testid="continuousFeedbackPreambleDisplay">
        <Alert severity="info">
          <Typography variant="body2" component="p" sx={{ whiteSpace: 'pre-line' }}>
            {`${t('feedbackView:continuousFeedbackInfo')}${smallCourseInfo}`}
          </Typography>
        </Alert>
      </Box>
      {preamble && (
        <Typography variant="body1" component="p" sx={styles.description}>
          {preamble}
        </Typography>
      )}
      <Formik initialValues={{ feedback: initialFeedback, activateSubmit: false }} onSubmit={handleSubmit}>
        {({ values, isSubmitting, setFieldValue }) => (
          <Form sx={styles.container}>
            {draftKey && <DraftSaver draftKey={draftKey} unchangedValue="" />}
            <FormikTextField
              name="feedback"
              label={t('norppaFeedback:feedback')}
              fullWidth
              minRows={4}
              multiline
              inputRef={inputRef}
            />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: '1rem' }}>
              {fewEnrolled && (
                <ConsentCheckbox
                  testId="continuous-feedback-consent-checkbox"
                  label={t('feedbackView:allowSubmitCheckbox', {
                    count: FEEDBACK_HIDDEN_STUDENT_COUNT,
                  })}
                  handleChange={setFieldValue}
                />
              )}
              <NorButton
                type="submit"
                color="primary"
                disabled={!values.feedback.length || isSubmitting || (fewEnrolled && !values.activateSubmit)}
                sx={styles.button}
              >
                {t('norppaFeedback:submit')}
              </NorButton>
            </Box>
          </Form>
        )}
      </Formik>
    </Box>
  )
}

export default ContinuousFeedbackForm
