import { Add, DeleteOutlined, FileCopyOutlined } from '@mui/icons-material'
import {
  Box,
  IconButton,
  Link as MuiLink,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material'
import { addDays } from 'date-fns'
import { useSnackbar } from 'notistack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'

import { LoadingProgress } from '../../../../components/common/LoadingProgress'
import { NorButton } from '../../../../components/common/NorButton'
import useAuthorizedUser from '../../../../hooks/useAuthorizedUser'
import useInteractiveMutation from '../../../../hooks/useInteractiveMutation'
import { getLanguageValue } from '../../../../util/languageUtils'
import { formatDate } from '../../../FeedbackTarget/tabs/FeedbackView/utils'
import { fetchManagedSurvey, useAllSurveys, useCreateSurvey, useDeleteSurvey } from '../../../StandaloneSurvey/api'
import { getManagePath } from '../../../StandaloneSurvey/paths'
import SurveyDialog, { toPeriod } from '../../../StandaloneSurvey/SurveyDialog'

const EMPTY_TEXT = { fi: '', sv: '', en: '' }

// Names are plain text in confirm() and aria-labels, i18next would HTML-escape them
const plain = { interpolation: { escapeValue: false } }

const CreateDialog = ({ title, notice, initialValues, sourceSurveyId, onClose }) => {
  const navigate = useNavigate()
  const createSurvey = useCreateSurvey()
  const create = useInteractiveMutation(async values => {
    const { id } = await createSurvey.mutateAsync({
      name: values.name,
      description: values.description,
      ...toPeriod(values),
      responsibleUserIds: values.responsibleUsers.map(u => u.id),
      sourceSurveyId,
    })
    navigate(`/standalone-surveys/${id}/edit`)
  })

  return (
    <SurveyDialog
      title={title}
      notice={notice}
      submitLabel={title}
      initialValues={initialValues}
      onSubmit={create}
      onClose={onClose}
    />
  )
}

const NewSurveyDialog = ({ onClose }) => {
  const { t } = useTranslation()
  const { authorizedUser } = useAuthorizedUser()

  return (
    <CreateDialog
      title={t('standaloneSurvey:createSurvey')}
      initialValues={{
        name: EMPTY_TEXT,
        description: EMPTY_TEXT,
        opensAt: addDays(new Date(), 1),
        closesAt: addDays(new Date(), 15),
        responsibleUsers: authorizedUser ? [authorizedUser] : [],
      }}
      onClose={onClose}
    />
  )
}

const DuplicateDialog = ({ source, onClose }) => {
  const { t } = useTranslation()

  return (
    <CreateDialog
      title={t('standaloneSurvey:duplicateSurvey')}
      notice={t('standaloneSurvey:duplicateInfo', { count: source.questions.length })}
      initialValues={{
        name: { ...EMPTY_TEXT, ...source.name },
        description: { ...EMPTY_TEXT, ...source.description },
        opensAt: null,
        closesAt: null,
        responsibleUsers: source.responsibleUsers,
      }}
      sourceSurveyId={source.id}
      onClose={onClose}
    />
  )
}

const StandaloneSurveysTab = () => {
  const { t, i18n } = useTranslation()
  const { enqueueSnackbar } = useSnackbar()
  const [creating, setCreating] = useState(false)
  const [duplicateSource, setDuplicateSource] = useState(null)
  const { data: surveys, isLoading } = useAllSurveys()
  const deleteSurvey = useDeleteSurvey()
  const remove = useInteractiveMutation(id => deleteSurvey.mutateAsync(id))

  // Fetched on click, so the copied description and responsible persons are current
  const openDuplicate = async id => {
    try {
      setDuplicateSource(await fetchManagedSurvey(id))
    } catch {
      enqueueSnackbar(t('common:unknownError'), { variant: 'error' })
    }
  }

  if (isLoading) return <LoadingProgress />

  return (
    <Box sx={{ mt: 3 }}>
      <NorButton color="primary" icon={<Add />} onClick={() => setCreating(true)}>
        {t('standaloneSurvey:createSurvey')}
      </NorButton>
      {creating && <NewSurveyDialog onClose={() => setCreating(false)} />}
      {duplicateSource && <DuplicateDialog source={duplicateSource} onClose={() => setDuplicateSource(null)} />}
      <Table sx={{ mt: 3 }}>
        <TableHead>
          <TableRow>
            <TableCell>{t('standaloneSurvey:name')}</TableCell>
            <TableCell>{t('editFeedbackTarget:opensAt')}</TableCell>
            <TableCell>{t('editFeedbackTarget:closesAt')}</TableCell>
            <TableCell>{t('standaloneSurvey:answers')}</TableCell>
            <TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {surveys?.map(survey => {
            const name = getLanguageValue(survey.name, i18n.language)
            return (
              <TableRow key={survey.id}>
                <TableCell>
                  <MuiLink component={Link} to={getManagePath(survey)}>
                    {name}
                  </MuiLink>
                </TableCell>
                <TableCell>{formatDate(new Date(survey.opensAt))}</TableCell>
                <TableCell>{formatDate(new Date(survey.closesAt))}</TableCell>
                <TableCell>{survey.responseCount}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  <Tooltip title={t('standaloneSurvey:duplicateSurvey')}>
                    <IconButton
                      aria-label={t('standaloneSurvey:duplicateLabel', { name, ...plain })}
                      onClick={() => openDuplicate(survey.id)}
                    >
                      <FileCopyOutlined />
                    </IconButton>
                  </Tooltip>
                  {survey.responseCount === 0 && (
                    <Tooltip title={t('standaloneSurvey:deleteSurvey')}>
                      <IconButton
                        aria-label={t('standaloneSurvey:deleteLabel', { name, ...plain })}
                        onClick={() => {
                          if (window.confirm(t('standaloneSurvey:deleteConfirm', { name, ...plain })))
                            void remove(survey.id)
                        }}
                      >
                        <DeleteOutlined />
                      </IconButton>
                    </Tooltip>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Box>
  )
}

export default StandaloneSurveysTab
