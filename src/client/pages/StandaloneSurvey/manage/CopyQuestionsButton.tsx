import type { Question } from '@common/types/question'

import { FileCopyOutlined } from '@mui/icons-material'
import {
  Alert,
  Autocomplete,
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from '@mui/material'
import { isAxiosError } from 'axios'
import { useField } from 'formik'
import { useSnackbar } from 'notistack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { LoadingProgress } from '../../../components/common/LoadingProgress'
import { NorButton } from '../../../components/common/NorButton'
import { getLanguageValue } from '../../../util/languageUtils'
import { formatDate } from '../../FeedbackTarget/tabs/FeedbackView/utils'
import { type CopySource, useCopyQuestions, useCopySources, useManagedSurvey } from '../api'

const TYPE_KEYS = {
  LIKERT: 'questionEditor:likertQuestion',
  OPEN: 'questionEditor:openQuestion',
  SINGLE_CHOICE: 'questionEditor:singleChoiceQuestion',
  MULTIPLE_CHOICE: 'questionEditor:multipleChoiceQuestion',
  TEXT: 'questionEditor:textualContent',
} as const

const QuestionPreview = ({ sourceId }: { sourceId: number }) => {
  const { t, i18n } = useTranslation()
  const { data: source, isLoading } = useManagedSurvey(sourceId)

  if (isLoading || !source) return <LoadingProgress />

  return (
    <List component="ol" dense>
      {source.questions.map(question => (
        <ListItem key={question.id} disableGutters>
          <ListItemText
            primary={
              question.type === 'TEXT'
                ? getLanguageValue(question.data.content, i18n.language)
                : getLanguageValue(question.data.label, i18n.language)
            }
            secondary={
              question.secondaryType === 'GROUPING' ? t('groups:groupingQuestion') : t(TYPE_KEYS[question.type])
            }
            slotProps={{ primary: { noWrap: true } }}
          />
        </ListItem>
      ))}
    </List>
  )
}

type CopyQuestionsDialogProps = {
  surveyId: number
  onClose: () => void
  onCopied: () => void
}

const CopyQuestionsDialog = ({ surveyId, onClose, onCopied }: CopyQuestionsDialogProps) => {
  const { t, i18n } = useTranslation()
  const { enqueueSnackbar } = useSnackbar()
  const { data: sources, isLoading } = useCopySources()
  const copyQuestions = useCopyQuestions(surveyId)
  const [selected, setSelected] = useState<CopySource | null>(null)

  const getName = (source: CopySource) => getLanguageValue(source.name, i18n.language) ?? ''
  const getDates = (source: CopySource) =>
    t('standaloneSurvey:dates', {
      opensAt: formatDate(new Date(source.opensAt)),
      closesAt: formatDate(new Date(source.closesAt)),
    })

  const handleCopy = async () => {
    if (!selected) return
    try {
      await copyQuestions.mutateAsync({ sourceSurveyId: selected.id })
      enqueueSnackbar(t('standaloneSurvey:copyQuestionsDone'), { variant: 'success' })
      onCopied()
    } catch (error) {
      const conflict = isAxiosError(error) && error.response?.status === 409
      enqueueSnackbar(t(conflict ? 'questionEditor:changedElsewhere' : 'common:unknownError'), { variant: 'error' })
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth>
      <DialogTitle>{t('standaloneSurvey:copyQuestions')}</DialogTitle>
      <DialogContent>
        {isLoading && <LoadingProgress />}
        {sources?.length === 0 && <Typography>{t('standaloneSurvey:copyQuestionsNoSources')}</Typography>}
        {!!sources?.length && (
          <Box display="flex" flexDirection="column" gap={2} pt={1}>
            <Alert severity="info">{t('standaloneSurvey:copyQuestionsInfo')}</Alert>
            <Autocomplete
              value={selected}
              onChange={(_event, value) => setSelected(value)}
              options={sources}
              getOptionLabel={getName}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderOption={({ key, ...props }, option) => (
                <li key={key} {...props}>
                  <ListItemText primary={getName(option)} secondary={getDates(option)} />
                </li>
              )}
              renderInput={params => <TextField {...params} label={t('standaloneSurvey:copyQuestionsSource')} />}
            />
            {selected && <QuestionPreview sourceId={selected.id} />}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <NorButton color="secondary" onClick={onClose}>
          {t('common:cancel')}
        </NorButton>
        <NorButton
          color="primary"
          icon={<FileCopyOutlined />}
          onClick={handleCopy}
          disabled={!selected || copyQuestions.isPending}
        >
          {selected
            ? t('standaloneSurvey:copyQuestionsConfirm', { count: selected.questionCount })
            : t('standaloneSurvey:copyQuestionsConfirmNoSelection')}
        </NorButton>
      </DialogActions>
    </Dialog>
  )
}

type CopyQuestionsButtonProps = {
  surveyId: number
  onCopied: () => void
  disabled?: boolean
}

/** Shown only while the survey has no questions, copying is allowed only into an empty survey */
const CopyQuestionsButton = ({ surveyId, onCopied, disabled = false }: CopyQuestionsButtonProps) => {
  const { t } = useTranslation()
  const [questionsField] = useField<Question[]>('questions')
  const [open, setOpen] = useState(false)

  if (questionsField.value.length > 0) return null

  return (
    <>
      <NorButton color="secondary" icon={<FileCopyOutlined />} onClick={() => setOpen(true)} disabled={disabled}>
        {t('standaloneSurvey:copyQuestions')}
      </NorButton>
      {open && <CopyQuestionsDialog surveyId={surveyId} onClose={() => setOpen(false)} onCopied={onCopied} />}
    </>
  )
}

export default CopyQuestionsButton
