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
import _ from 'lodash'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'

import { LoadingProgress } from '../../../../components/common/LoadingProgress'
import { NorButton } from '../../../../components/common/NorButton'
import useAuthorizedUser from '../../../../hooks/useAuthorizedUser'
import useInteractiveMutation from '../../../../hooks/useInteractiveMutation'
import { getLanguageValue } from '../../../../util/languageUtils'
import { formatDate } from '../../../FeedbackTarget/tabs/FeedbackView/utils'
import { useAllSurveys, useCreateSurvey, useDeleteSurvey, useManagedSurvey } from '../../../StandaloneSurvey/api'
import SurveyDialog, { toPeriod } from '../../../StandaloneSurvey/SurveyDialog'

const EMPTY_TEXT = { fi: '', sv: '', en: '' }

/** "Staff survey 2025" becomes "Staff survey 2026" */
const bumpYears = name => _.mapValues(name, value => value?.replace(/\b20\d\d\b/g, year => Number(year) + 1))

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
    <SurveyDialog title={title} notice={notice} initialValues={initialValues} onSubmit={create} onClose={onClose} />
  )
}

const NewSurveyDialog = ({ onClose }) => {
  const { authorizedUser } = useAuthorizedUser()

  return (
    <CreateDialog
      title="Create standalone survey"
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

const DuplicateDialog = ({ surveyId, onClose }) => {
  const { i18n } = useTranslation()
  const { data: source } = useManagedSurvey(surveyId)
  if (!source) return null

  const questionCount = source.questions.length

  return (
    <CreateDialog
      title={`Duplicate ${getLanguageValue(source.name, i18n.language)}`}
      notice={`The description, responsible persons and ${questionCount} question${questionCount === 1 ? '' : 's'} are copied. Answers, logs and the link are not. Open questions become not public.`}
      initialValues={{
        name: { ...EMPTY_TEXT, ...bumpYears(source.name) },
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
  const { i18n } = useTranslation()
  const [creating, setCreating] = useState(false)
  const [duplicatingId, setDuplicatingId] = useState(null)
  const { data: surveys, isLoading } = useAllSurveys()
  const deleteSurvey = useDeleteSurvey()
  const remove = useInteractiveMutation(id => deleteSurvey.mutateAsync(id))

  if (isLoading) return <LoadingProgress />

  return (
    <Box sx={{ mt: 3 }}>
      <NorButton color="primary" icon={<Add />} onClick={() => setCreating(true)}>
        Create survey
      </NorButton>
      {creating && <NewSurveyDialog onClose={() => setCreating(false)} />}
      {duplicatingId && <DuplicateDialog surveyId={duplicatingId} onClose={() => setDuplicatingId(null)} />}
      <Table sx={{ mt: 3 }}>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell>Opens</TableCell>
            <TableCell>Closes</TableCell>
            <TableCell>Answers</TableCell>
            <TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {surveys?.map(survey => {
            const name = getLanguageValue(survey.name, i18n.language)
            return (
              <TableRow key={survey.id}>
                <TableCell>
                  <MuiLink component={Link} to={`/standalone-surveys/${survey.id}`}>
                    {name}
                  </MuiLink>
                </TableCell>
                <TableCell>{formatDate(new Date(survey.opensAt))}</TableCell>
                <TableCell>{formatDate(new Date(survey.closesAt))}</TableCell>
                <TableCell>{survey.responseCount}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  <Tooltip title="Duplicate">
                    <IconButton aria-label={`Duplicate ${name}`} onClick={() => setDuplicatingId(survey.id)}>
                      <FileCopyOutlined />
                    </IconButton>
                  </Tooltip>
                  {survey.responseCount === 0 && (
                    <Tooltip title="Delete">
                      <IconButton
                        aria-label={`Delete ${name}`}
                        onClick={() => {
                          if (window.confirm(`Delete "${name}"?`)) void remove(survey.id)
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
