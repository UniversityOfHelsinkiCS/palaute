import { Add, DeleteOutlined } from '@mui/icons-material'
import { Box, IconButton, Link as MuiLink, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material'
import { addDays } from 'date-fns'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'

import { LoadingProgress } from '../../../../components/common/LoadingProgress'
import { NorButton } from '../../../../components/common/NorButton'
import useAuthorizedUser from '../../../../hooks/useAuthorizedUser'
import useInteractiveMutation from '../../../../hooks/useInteractiveMutation'
import { getLanguageValue } from '../../../../util/languageUtils'
import { formatDate } from '../../../FeedbackTarget/tabs/FeedbackView/utils'
import { useAllSurveys, useCreateSurvey, useDeleteSurvey } from '../../../StandaloneSurvey/api'
import SurveyDialog, { toPeriod } from '../../../StandaloneSurvey/SurveyDialog'

const CreateDialog = ({ onClose }) => {
  const navigate = useNavigate()
  const { authorizedUser } = useAuthorizedUser()
  const createSurvey = useCreateSurvey()
  const create = useInteractiveMutation(async values => {
    const { id } = await createSurvey.mutateAsync({
      name: values.name,
      description: values.description,
      ...toPeriod(values),
      responsibleUserIds: values.responsibleUsers.map(u => u.id),
    })
    navigate(`/standalone-surveys/${id}/edit`)
  })

  return (
    <SurveyDialog
      title="Create standalone survey"
      initialValues={{
        name: { fi: '', sv: '', en: '' },
        description: { fi: '', sv: '', en: '' },
        opensAt: addDays(new Date(), 1),
        closesAt: addDays(new Date(), 15),
        responsibleUsers: authorizedUser ? [authorizedUser] : [],
      }}
      onSubmit={create}
      onClose={onClose}
    />
  )
}

const StandaloneSurveysTab = () => {
  const { i18n } = useTranslation()
  const [creating, setCreating] = useState(false)
  const { data: surveys, isLoading } = useAllSurveys()
  const deleteSurvey = useDeleteSurvey()
  const remove = useInteractiveMutation(id => deleteSurvey.mutateAsync(id))

  if (isLoading) return <LoadingProgress />

  return (
    <Box sx={{ mt: 3 }}>
      <NorButton color="primary" icon={<Add />} onClick={() => setCreating(true)}>
        Create survey
      </NorButton>
      {creating && <CreateDialog onClose={() => setCreating(false)} />}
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
                <TableCell>
                  {survey.responseCount === 0 && (
                    <IconButton
                      aria-label={`Delete ${name}`}
                      onClick={() => {
                        if (window.confirm(`Delete "${name}"?`)) void remove(survey.id)
                      }}
                    >
                      <DeleteOutlined />
                    </IconButton>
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
