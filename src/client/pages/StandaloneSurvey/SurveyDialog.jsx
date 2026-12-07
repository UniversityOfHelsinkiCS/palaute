import { Alert, Box, Dialog, DialogActions, DialogContent, DialogTitle, Grid2 as Grid } from '@mui/material'
import { endOfDay, startOfDay } from 'date-fns'
import { Form, Formik } from 'formik'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import AlertLink from '../../components/common/AlertLink'
import FormikDatePicker from '../../components/common/FormikDatePicker'
import FormikLocalesFieldEditor from '../../components/common/FormikLocalesFieldEditor'
import { NorButton } from '../../components/common/NorButton'
import { validateFeedbackPeriod } from '../FeedbackTarget/Dates/utils'
import { ResponsibleTeachersSelector } from '../Organisation/OrganisationSurveyEditor'

export const toPeriod = ({ opensAt, closesAt }) => ({
  opensAt: startOfDay(new Date(opensAt)),
  closesAt: endOfDay(new Date(closesAt)),
})

const SurveyDialog = ({
  title,
  notice,
  submitLabel,
  initialValues,
  onSubmit,
  onClose,
  isOpen = false,
  isOver = false,
  disablePast = true,
  canEditOpensAt = true,
  requireChanges = false,
}) => {
  const { t } = useTranslation()
  const titleId = useId()

  const validate = values => {
    const closesAt = values.closesAt && endOfDay(values.closesAt)
    const errors = validateFeedbackPeriod(isOpen || isOver, isOver)({ ...values, closesAt })
    if (!values.opensAt) errors.opensAt = 'validationErrors:required'
    if (!values.closesAt) errors.closesAt = 'validationErrors:required'
    if (!Object.values(values.name ?? {}).some(value => value?.trim()))
      errors.name = { fi: 'validationErrors:required' }
    if (values.responsibleUsers.length === 0) errors.responsibleUsers = t('standaloneSurvey:responsibleUsersRequired')
    return errors
  }

  return (
    <Formik
      initialValues={initialValues}
      onSubmit={async values => {
        if (await onSubmit(values)) onClose()
      }}
      validate={validate}
    >
      {({ dirty, isSubmitting }) => (
        <Dialog
          open
          maxWidth={false}
          fullWidth
          aria-labelledby={titleId}
          // A stray click outside must not discard the edits
          onClose={(_, reason) => reason !== 'backdropClick' && !isSubmitting && onClose()}
        >
          {/* The form wraps the content and actions, so it must keep the dialog's scrolling layout */}
          <Box component={Form} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <DialogTitle id={titleId}>{title}</DialogTitle>
            <DialogContent>
              <Grid container spacing={3}>
                {notice && (
                  <Grid size={12}>
                    <Alert severity="info">{notice}</Alert>
                  </Grid>
                )}
                <FormikLocalesFieldEditor name="name" localesLabelString="standaloneSurvey:name" gutterBottom={false} />
                <FormikLocalesFieldEditor
                  name="description"
                  localesLabelString="standaloneSurvey:description"
                  showLanguageHeading={false}
                  gutterBottom={false}
                  multiline
                />
                <Grid size={12}>
                  <Alert severity="info" role="presentation">
                    {t('questionEditor:markdownSupport')}{' '}
                    <AlertLink href={t('links:markdownHelp')} target="_blank">
                      {t('feedbackResponse:markdownLink')}
                    </AlertLink>
                  </Alert>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                  <FormikDatePicker
                    name="opensAt"
                    label={t('editFeedbackTarget:opensAt')}
                    disablePast={disablePast}
                    disabled={!canEditOpensAt}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                  <FormikDatePicker
                    name="closesAt"
                    label={t('editFeedbackTarget:closesAt')}
                    disablePast={disablePast}
                  />
                </Grid>
                <Grid size={12}>
                  <ResponsibleTeachersSelector name="responsibleUsers" />
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions sx={{ p: 3, pt: 1 }}>
              <NorButton color="primary" type="submit" disabled={isSubmitting || (requireChanges && !dirty)}>
                {submitLabel ?? t('common:save')}
              </NorButton>
              <NorButton color="cancel" type="button" disabled={isSubmitting} onClick={onClose}>
                {t('common:cancel')}
              </NorButton>
            </DialogActions>
          </Box>
        </Dialog>
      )}
    </Formik>
  )
}

export default SurveyDialog
