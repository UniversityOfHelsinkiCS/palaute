import { Add, ArrowBack, FileCopyOutlined } from '@mui/icons-material'
import {
  Alert,
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Typography,
} from '@mui/material'
import { isAxiosError } from 'axios'
import { useSnackbar } from 'notistack'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CardHeading } from '../../../components/common/CardHeading'
import { ContentCard } from '../../../components/common/ContentCard'
import { LoadingProgress } from '../../../components/common/LoadingProgress'
import { NorButton } from '../../../components/common/NorButton'
import { getLanguageValue } from '../../../util/languageUtils'
import { formatDate } from '../../FeedbackTarget/tabs/FeedbackView/utils'
import { type CopySource, type ManagedSurvey, useCopyQuestions, useManagedSurvey } from '../api'

const LISTED_SOURCES = 10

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
  source: CopySource
  onClose: () => void
  onCopied: (survey: ManagedSurvey) => void
}

const CopyQuestionsDialog = ({ surveyId, source, onClose, onCopied }: CopyQuestionsDialogProps) => {
  const { t } = useTranslation()
  const { enqueueSnackbar } = useSnackbar()
  const { getName, getDates } = useSourceText()
  const copyQuestions = useCopyQuestions(surveyId)

  const handleCopy = async () => {
    try {
      const survey = await copyQuestions.mutateAsync({ sourceSurveyId: source.id })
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
        <Box display="flex" flexDirection="column" gap={2}>
          <Alert severity="info">{t('standaloneSurvey:copyQuestionsInfo')}</Alert>
          <Box>
            <Typography variant="subtitle1" component="h3">
              {getName(source)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {getDates(source)}
            </Typography>
          </Box>
          <QuestionPreview sourceId={source.id} />
        </Box>
      </DialogContent>
      <DialogActions>
        <NorButton color="secondary" onClick={onClose}>
          {t('common:cancel')}
        </NorButton>
        <NorButton color="primary" icon={<FileCopyOutlined />} onClick={handleCopy} disabled={copyQuestions.isPending}>
          {t('standaloneSurvey:copyQuestionsConfirm', { count: source.questionCount })}
        </NorButton>
      </DialogActions>
    </Dialog>
  )
}

type SourceListProps = {
  sources: CopySource[]
  onChoose: (source: CopySource) => void
}

const SourceList = ({ sources, onChoose }: SourceListProps) => {
  const { t } = useTranslation()
  const { getName, getDates } = useSourceText()
  const [showAll, setShowAll] = useState(false)
  const firstRevealedRef = useRef<HTMLButtonElement>(null)
  // Show all uncovers at least two surveys, so with 11 only 9 are listed
  const collapsed = !showAll && sources.length > LISTED_SOURCES
  const shownCount = Math.min(LISTED_SOURCES, sources.length - 2)
  const listed = collapsed ? sources.slice(0, shownCount) : sources

  // The show all button disappears, so focus moves to the first revealed survey
  useEffect(() => {
    if (showAll) firstRevealedRef.current?.focus()
  }, [showAll])

  return (
    <>
      <List disablePadding>
        {listed.map((source, index) => (
          <ListItem key={source.id} disableGutters divider={index < listed.length - 1} sx={{ gap: 2 }}>
            <ListItemText
              primary={getName(source)}
              secondary={`${getDates(source)} · ${t('standaloneSurvey:questionCount', { count: source.questionCount })}`}
              sx={{ minWidth: 0 }}
              slotProps={{
                primary: { id: `copy-source-${source.id}`, noWrap: true, title: getName(source) },
                secondary: { noWrap: true },
              }}
            />
            <NorButton
              color="secondary"
              icon={<FileCopyOutlined />}
              aria-describedby={`copy-source-${source.id}`}
              ref={index === shownCount ? firstRevealedRef : undefined}
              sx={{ flexShrink: 0 }}
              onClick={() => onChoose(source)}
            >
              {t('standaloneSurvey:startCopySource')}
            </NorButton>
          </ListItem>
        ))}
      </List>
      {collapsed && (
        <NorButton color="empty" onClick={() => setShowAll(true)} sx={{ alignSelf: 'flex-start' }}>
          {t('standaloneSurvey:startShowAll', { count: sources.length })}
        </NorButton>
      )}
    </>
  )
}

type StartScreenProps = {
  surveyId: number
  sources: CopySource[]
  onStartFromScratch: () => void
  onCopied: (survey: ManagedSurvey) => void
}

const choiceSx = { flex: 1, py: 3 }

/** Offered for a survey without questions, copying is allowed only into an empty survey */
const StartScreen = ({ surveyId, sources, onStartFromScratch, onCopied }: StartScreenProps) => {
  const { t } = useTranslation()
  const [copying, setCopying] = useState(false)
  const [dialogSource, setDialogSource] = useState<CopySource | null>(null)
  const copyTitleRef = useRef<HTMLHeadingElement>(null)
  const copyChoiceRef = useRef<HTMLButtonElement>(null)
  const switched = useRef(false)

  // The step's content is replaced, so focus moves to the new step or back to the choice that left it
  useEffect(() => {
    if (switched.current) (copying ? copyTitleRef : copyChoiceRef).current?.focus()
  }, [copying])

  const switchStep = (toCopying: boolean) => {
    switched.current = true
    setCopying(toCopying)
  }

  return (
    <ContentCard variant="outlined" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {copying ? (
        <>
          <NorButton
            color="empty"
            icon={<ArrowBack />}
            onClick={() => switchStep(false)}
            // The text button's padding, less the icon's own negative margin, would push it in from the card's edges
            sx={{ alignSelf: 'flex-start', ml: -0.5, mt: -0.75 }}
          >
            {t('common:goBack')}
          </NorButton>
          <Typography variant="h5" component="h2" ref={copyTitleRef} tabIndex={-1}>
            {t('standaloneSurvey:startCopyTitle')}
          </Typography>
          <SourceList sources={sources} onChoose={setDialogSource} />
        </>
      ) : (
        <>
          <CardHeading variant="h5" component="h2" sx={{ mb: 0 }}>
            {t('standaloneSurvey:startTitle')}
          </CardHeading>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>
            <NorButton color="secondary" size="large" icon={<Add />} onClick={onStartFromScratch} sx={choiceSx}>
              {t('standaloneSurvey:startFromScratch')}
            </NorButton>
            <NorButton
              color="secondary"
              size="large"
              icon={<FileCopyOutlined />}
              ref={copyChoiceRef}
              onClick={() => switchStep(true)}
              sx={choiceSx}
            >
              {t('standaloneSurvey:startCopy')}
            </NorButton>
          </Box>
        </>
      )}
      {dialogSource && (
        <CopyQuestionsDialog
          surveyId={surveyId}
          source={dialogSource}
          onClose={() => setDialogSource(null)}
          onCopied={onCopied}
        />
      )}
    </ContentCard>
  )
}

export default StartScreen
