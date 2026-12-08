import { Autocomplete, Box, Dialog, Grid2 as Grid, Typography, TextField, DialogTitle } from '@mui/material'
import { useFormikContext, Form, Formik } from 'formik'
import { debounce } from 'lodash-es'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import FormikDatePicker from '../../components/common/FormikDatePicker'
import FormikLocalesFieldEditor from '../../components/common/FormikLocalesFieldEditor'
import { NorButton } from '../../components/common/NorButton'
import apiClient from '../../util/apiClient'
import CourseSearchInput from './CourseSearchInput'
import StudentNumberInput from './StudentNumberInput'

export const ResponsibleTeachersSelector = ({ name, title, ...props }) => {
  const { t } = useTranslation()
  const formikProps = useFormikContext()
  const [potentialUsers, setPotentialUsers] = useState([])

  const hasError = formikProps.touched[name] && formikProps.errors[name]
  const errorText = formikProps.errors[name]

  const handleChange = debounce(async ({ target }) => {
    const query = target.value
    if (query.length < 5) return

    const params = {
      user: query,
    }

    const { data } = await apiClient.get('/users', { params })
    const { persons } = data

    setPotentialUsers(persons)
  }, 1000)

  return (
    <Box>
      {title && (
        <Typography variant="body1" mb={2}>
          {title}
        </Typography>
      )}

      <Autocomplete
        {...props}
        data-testid="formik-responsible-teacher-input"
        id={name}
        name={name}
        multiple
        fullWidth
        value={formikProps.values[name]}
        onChange={(_, teachers) => formikProps.setFieldValue(name, teachers)}
        onBlur={formikProps.handleBlur}
        options={potentialUsers}
        getOptionDisabled={option => formikProps.values[name].some(v => v.id === option.id)}
        onInputChange={handleChange}
        getOptionLabel={option => `${option.firstName} ${option.lastName} (${option.email})`}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        autoHighlight
        slotProps={{
          chip: {
            'data-testid': `formik-responsible-teacher-input-field-chip`,
          },
        }}
        renderInput={params => (
          <TextField
            {...params}
            slotProps={{
              htmlInput: {
                ...params.inputProps,
                'data-testid': 'formik-responsible-teacher-input-field',
              },
              formHelperText: {
                role: hasError ? 'alert' : undefined,
              },
            }}
            label={t('organisationSurveys:responsibleTeachers')}
            error={Boolean(hasError)}
            helperText={hasError ? errorText : ''}
          />
        )}
        renderOption={(props, option) => (
          <li {...props} key={option.id}>
            {`${option.firstName} ${option.lastName} (${option.email})`}
          </li>
        )}
      />
    </Box>
  )
}

const OrganisationSurveyForm = ({ organisationCode, editView }) => {
  const { t } = useTranslation()

  return (
    <Grid spacing={4} container>
      <FormikLocalesFieldEditor name="name" localesLabelString="organisationSurveys:newSurveyName" />

      <Grid size={{ xs: 12, sm: 12, md: 6 }}>
        <FormikDatePicker name="startDate" label={t('organisationSurveys:startDate')} />
      </Grid>
      <Grid size={{ xs: 12, sm: 12, md: 6 }}>
        <FormikDatePicker name="endDate" label={t('organisationSurveys:endDate')} />
      </Grid>

      <Grid size={12}>
        <ResponsibleTeachersSelector
          name="teachers"
          title={
            editView
              ? t('organisationSurveys:editResponsibleTeacherTitle')
              : t('organisationSurveys:responsibleTeacherTitle')
          }
          label={t('organisationSurveys:responsibleTeacherEmail')}
        />
      </Grid>

      <Grid size={12}>
        <StudentNumberInput
          name="studentNumbers"
          title={
            editView ? t('organisationSurveys:editStudentNumberTitle') : t('organisationSurveys:studentNumberTitle')
          }
          editView={editView}
        />
      </Grid>
      <CourseSearchInput organisationCode={organisationCode} />
    </Grid>
  )
}

const OrganisationSurveyEditor = ({
  title,
  initialValues,
  validationSchema,
  handleSubmit,
  editing,
  onStopEditing,
  editView = false,
  organisationCode,
}) => {
  const { t } = useTranslation()

  return (
    <Dialog maxWidth={false} open={editing} onClose={onStopEditing}>
      <DialogTitle data-testid="organisation-surveys-editor-title">{title}</DialogTitle>
      <Formik
        initialValues={initialValues}
        onSubmit={handleSubmit}
        validateOnChange={false}
        validationSchema={validationSchema}
      >
        {({ isSubmitting }) => {
          const disabled = isSubmitting

          return (
            <Form>
              <Box sx={{ m: 4, mt: 1 }}>
                <OrganisationSurveyForm organisationCode={organisationCode} editView={editView} />
                <Box sx={{ mt: 4, display: 'flex', justifyContent: 'right', gap: 2 }}>
                  <NorButton
                    data-testid="organisation-survey-editor-save"
                    disabled={disabled}
                    color="primary"
                    type="submit"
                  >
                    {t('common:save')}
                  </NorButton>
                  <NorButton
                    data-testid="organisation-survey-editor-cancel"
                    color="cancel"
                    type="button"
                    onClick={onStopEditing}
                  >
                    {t('common:cancel')}
                  </NorButton>
                </Box>
              </Box>
            </Form>
          )
        }}
      </Formik>
    </Dialog>
  )
}

export default OrganisationSurveyEditor
