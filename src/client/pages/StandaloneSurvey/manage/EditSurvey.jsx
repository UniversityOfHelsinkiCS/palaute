import { SettingsOutlined } from '@mui/icons-material'
import { isSameDay } from 'date-fns'
import { isEqual } from 'lodash-es'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

import { NorButton } from '../../../components/common/NorButton'
import useInteractiveMutation from '../../../hooks/useInteractiveMutation'
import { useUpdateResponsibleUsers, useUpdateSurvey } from '../api'
import SurveyDialog, { toPeriod } from '../SurveyDialog'

const EditSurveyDialog = ({ survey, isOpen, isOver, onClose }) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const updateSurvey = useUpdateSurvey(survey.id)
  const updateResponsibleUsers = useUpdateResponsibleUsers(survey.id)
  const isAdmin = survey.access.isAdmin

  const initialValues = {
    name: survey.name,
    description: survey.description,
    opensAt: new Date(survey.opensAt),
    closesAt: new Date(survey.closesAt),
    responsibleUsers: survey.responsibleUsers,
  }

  const save = useInteractiveMutation(async values => {
    const { opensAt, closesAt } = toPeriod(values)
    const details = {
      ...(isEqual(values.name, initialValues.name) ? {} : { name: values.name }),
      ...(isEqual(values.description, initialValues.description) ? {} : { description: values.description }),
      ...(isSameDay(opensAt, initialValues.opensAt) ? {} : { opensAt }),
      ...(isSameDay(closesAt, initialValues.closesAt) ? {} : { closesAt }),
    }
    if (Object.keys(details).length) await updateSurvey.mutateAsync(details)

    const userIds = values.responsibleUsers.map(u => u.id)
    if (
      !isEqual(
        userIds,
        initialValues.responsibleUsers.map(u => u.id)
      )
    ) {
      const updated = await updateResponsibleUsers.mutateAsync({ userIds })
      if (!updated.access.canManage) navigate('/courses')
    }
  })

  return (
    <SurveyDialog
      title={t('organisationSurveys:editSurvey')}
      initialValues={initialValues}
      onSubmit={save}
      onClose={onClose}
      isOpen={isOpen}
      isOver={isOver}
      disablePast={!isAdmin}
      canEditOpensAt={survey.access.canEditOpensAt}
      requireChanges
    />
  )
}

const EditSurvey = ({ survey, isOpen, isOver }) => {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)

  return (
    <>
      <NorButton
        data-testid="standalone-survey-edit"
        color="primary"
        icon={<SettingsOutlined />}
        aria-haspopup="dialog"
        onClick={() => setEditing(true)}
      >
        {t('organisationSurveys:editSurvey')}
      </NorButton>
      {editing && (
        <EditSurveyDialog survey={survey} isOpen={isOpen} isOver={isOver} onClose={() => setEditing(false)} />
      )}
    </>
  )
}

export default EditSurvey
