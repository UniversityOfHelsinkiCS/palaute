import type { ReactNode } from 'react'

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
  ListItemButton,
  ListItemText,
  Paper,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material'
import { isAxiosError } from 'axios'
import { useSnackbar } from 'notistack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { LoadingProgress } from '../../../components/common/LoadingProgress'
import { NorButton } from '../../../components/common/NorButton'
import { getLanguageValue } from '../../../util/languageUtils'
import { formatDate } from '../../FeedbackTarget/tabs/FeedbackView/utils'
import { type CopySource, type ManagedSurvey, useCopyQuestions, useCopySources, useManagedSurvey } from '../api'

const LISTED_SOURCES = 3

const TYPE_KEYS = {
  LIKERT: 'questionEditor:likertQuestion',
  OPEN: 'questionEditor:openQuestion',
  SINGLE_CHOICE: 'questionEditor:singleChoiceQuestion',
  MULTIPLE_CHOICE: 'questionEditor:multipleChoiceQuestion',
  TEXT: 'questionEditor:textualContent',
} as const

const useSourceText = () => {
  const { t, i18n } = useTranslation()
  return {
    getName: (source: CopySource) => getLanguageValue(source.name, i18n.language) ?? '',
    getDates: (source: CopySource) =>
      t('standaloneSurvey:dates', {
        opensAt: formatDate(new Date(source.opensAt)),
        closesAt: formatDate(new Date(source.closesAt)),
      }),
  }
}

const QuestionPreview = ({ sourceId }: { sourceId: number }) => {
  const { t, i18n } = useTranslation()
  const { data: source, isError } = useManagedSurvey(sourceId)

  if (isError) return <Alert severity="error">{t('common:unknownError')}</Alert>
  if (!source) return <LoadingProgress />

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
  sources: CopySource[]
  initialSource: CopySource | null
  onClose: () => void
  onCopied: (survey: ManagedSurvey) => void
}

const CopyQuestionsDialog = ({ surveyId, sources, initialSource, onClose, onCopied }: CopyQuestionsDialogProps) => {
  const { t } = useTranslation()
  const { enqueueSnackbar } = useSnackbar()
  const { getName, getDates } = useSourceText()
  const copyQuestions = useCopyQuestions(surveyId)
  const [selected, setSelected] = useState(initialSource)

  const handleCopy = async () => {
    if (!selected) return
    try {
      const survey = await copyQuestions.mutateAsync({ sourceSurveyId: selected.id })
      enqueueSnackbar(t('standaloneSurvey:copyQuestionsDone'), { variant: 'success' })
      onCopied(survey)
    } catch (error) {
      const conflict = isAxiosError(error) && error.response?.status === 409
      enqueueSnackbar(t(conflict ? 'questionEditor:changedElsewhere' : 'common:unknownError'), { variant: 'error' })
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth>
      <DialogTitle>{t('standaloneSurvey:copyQuestions')}</DialogTitle>
      <DialogContent>
        <Box display="flex" flexDirection="column" gap={2} pt={1}>
          <Alert severity="info">{t('standaloneSurvey:copyQuestionsInfo')}</Alert>
          <Autocomplete
            value={selected}
            onChange={(_event, value) => setSelected(value)}
            options={sources}
            getOptionLabel={getName}
            getOptionKey={option => option.id}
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

const StartCard = ({ title, info, children }: { title: string; info: string; children: ReactNode }) => (
  <Paper variant="outlined" sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Typography variant="h6" component="h3">
      {title}
    </Typography>
    <Typography color="text.secondary">{info}</Typography>
    {children}
  </Paper>
)

type StartScreenProps = {
  surveyId: number
  addButtons: ReactNode
  onCopied: (survey: ManagedSurvey) => void
}

/** Shown while the survey has no questions, copying is allowed only into an empty survey */
const StartScreen = ({ surveyId, addButtons, onCopied }: StartScreenProps) => {
  const { t } = useTranslation()
  const { getName, getDates } = useSourceText()
  const { data: sources = [], isLoading } = useCopySources()
  // undefined: closed, null: open without a chosen survey
  const [dialogSource, setDialogSource] = useState<CopySource | null>()
  const showCopy = isLoading || sources.length > 0

  return (
    <Box display="flex" flexDirection="column" gap={2}>
      <Typography variant="h5" component="h2">
        {t('standaloneSurvey:startTitle')}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            md: showCopy ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 28rem)',
          },
          gap: 3,
          alignItems: 'start',
        }}
      >
        {showCopy && (
          <StartCard title={t('standaloneSurvey:startCopy')} info={t('standaloneSurvey:startCopyInfo')}>
            <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {isLoading
                ? Array.from({ length: LISTED_SOURCES }, (_, index) => (
                    <Skeleton key={index} variant="rounded" height={64} />
                  ))
                : sources.slice(0, LISTED_SOURCES).map(source => (
                    <ListItem key={source.id} disablePadding>
                      <ListItemButton
                        onClick={() => setDialogSource(source)}
                        sx={{ border: 1, borderColor: 'divider', borderRadius: 1, gap: 2 }}
                      >
                        <ListItemText primary={getName(source)} secondary={getDates(source)} />
                        <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
                          {t('standaloneSurvey:questionCount', { count: source.questionCount })}
                        </Typography>
                      </ListItemButton>
                    </ListItem>
                  ))}
            </List>
            {sources.length > LISTED_SOURCES && (
              <NorButton color="secondary" onClick={() => setDialogSource(null)} sx={{ alignSelf: 'flex-start' }}>
                {t('standaloneSurvey:startSearchAll', { count: sources.length })}
              </NorButton>
            )}
          </StartCard>
        )}
        <StartCard title={t('standaloneSurvey:startFromScratch')} info={t('standaloneSurvey:startFromScratchInfo')}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>{addButtons}</Box>
        </StartCard>
      </Box>
      {dialogSource !== undefined && (
        <CopyQuestionsDialog
          surveyId={surveyId}
          sources={sources}
          initialSource={dialogSource}
          onClose={() => setDialogSource(undefined)}
          onCopied={onCopied}
        />
      )}
    </Box>
  )
}

export default StartScreen
