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
  Divider,
  List,
  ListItem,
  ListItemText,
  Paper,
  Skeleton,
  Stack,
  TextField,
  type Theme,
  Typography,
  useMediaQuery,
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

const StartChoice = ({ title, grow = false, children }: { title: string; grow?: boolean; children: ReactNode }) => (
  <Box sx={{ flex: grow ? 1 : 'none', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Typography variant="h6" component="h3">
      {title}
    </Typography>
    {children}
  </Box>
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
  const listed = sources.slice(0, LISTED_SOURCES)
  const sideBySide = useMediaQuery<Theme>(theme => theme.breakpoints.up('md'))

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 4 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h5" component="h2">
        {t('standaloneSurvey:startTitle')}
      </Typography>
      <Stack
        direction={sideBySide ? 'row' : 'column'}
        spacing={4}
        divider={<Divider orientation={sideBySide ? 'vertical' : 'horizontal'} flexItem />}
      >
        <StartChoice title={t('standaloneSurvey:startFromScratch')}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>{addButtons}</Box>
        </StartChoice>
        {showCopy && (
          <StartChoice title={t('standaloneSurvey:startCopy')} grow>
            <List disablePadding>
              {isLoading
                ? Array.from({ length: LISTED_SOURCES }, (_, index) => (
                    <Skeleton key={index} variant="rounded" height={56} sx={{ my: 1 }} />
                  ))
                : listed.map((source, index) => (
                    <ListItem
                      key={source.id}
                      disableGutters
                      divider={index < listed.length - 1}
                      sx={{ gap: 2, flexWrap: 'wrap' }}
                    >
                      <ListItemText
                        primary={getName(source)}
                        secondary={`${getDates(source)} · ${t('standaloneSurvey:questionCount', { count: source.questionCount })}`}
                        slotProps={{ primary: { id: `copy-source-${source.id}` } }}
                      />
                      <NorButton
                        color="secondary"
                        icon={<FileCopyOutlined />}
                        aria-describedby={`copy-source-${source.id}`}
                        onClick={() => setDialogSource(source)}
                      >
                        {t('standaloneSurvey:startCopySource')}
                      </NorButton>
                    </ListItem>
                  ))}
            </List>
            {sources.length > LISTED_SOURCES && (
              <NorButton color="empty" onClick={() => setDialogSource(null)} sx={{ alignSelf: 'flex-start' }}>
                {t('standaloneSurvey:startShowAll', { count: sources.length })}
              </NorButton>
            )}
          </StartChoice>
        )}
      </Stack>
      {dialogSource !== undefined && (
        <CopyQuestionsDialog
          surveyId={surveyId}
          sources={sources}
          initialSource={dialogSource}
          onClose={() => setDialogSource(undefined)}
          onCopied={onCopied}
        />
      )}
    </Paper>
  )
}

export default StartScreen
