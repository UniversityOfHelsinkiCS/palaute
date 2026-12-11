import { Box } from '@mui/material'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { LoadingProgress } from '../../../components/common/LoadingProgress'
import QuestionEditor from '../../../components/QuestionEditor/QuestionEditor'
import { SaveRejected } from '../../../components/QuestionEditor/useQuestionSaving'
import { sortAllFollowUps, validateQuestions } from '../../../components/QuestionEditor/utils'
import useInteractiveMutation from '../../../hooks/useInteractiveMutation'
import { useCopySources, useSetQuestionPublicity, useUpdateQuestions } from '../api'
import StartScreen from './StartScreen'

const withPublicity = (survey, publicQuestionIds) =>
  survey.questions.map(q => ({ ...q, public: publicQuestionIds.includes(q.id) }))

const EditQuestions = ({ survey }) => {
  const { t } = useTranslation()
  const updateQuestions = useUpdateQuestions(survey.id)
  const setPublicity = useSetQuestionPublicity(survey.id)
  const savePublicity = useInteractiveMutation(publicity => setPublicity.mutateAsync(publicity))
  // The editor reads its initial values once, so it's remounted to show copied questions
  const [copiedVersion, setCopiedVersion] = useState(0)
  // Offered only when the tab opens on an empty survey, removing every question later doesn't bring it back
  const [offerStart] = useState(survey.questions.length === 0)
  const [leftStart, setLeftStart] = useState(false)
  const { data: sources = [], isLoading: sourcesLoading } = useCopySources(offerStart)

  const initialValues = useMemo(
    () => ({
      // Follow-ups saved in another order are grouped by condition as the editor keeps them
      questions: sortAllFollowUps(
        withPublicity(survey, survey.publicQuestionIds).map(q => ({
          ...q,
          editable: true,
          publicityConfigurable: q.secondaryType !== 'GROUPING',
        }))
      ),
      groupingQuestion: null,
    }),
    [survey]
  )
  // Focus would be lost with the replaced start screen
  const focusAfterStart = useCallback(
    node => {
      if (leftStart) node?.focus()
    },
    [leftStart]
  )

  // The copied survey reaches this page a moment after the copy resolves
  if (survey.questionsVersion < copiedVersion) return null

  if (offerStart && !leftStart) {
    if (sourcesLoading) return <LoadingProgress />
    if (sources.length > 0)
      return (
        <StartScreen
          surveyId={survey.id}
          sources={sources}
          onStartFromScratch={() => setLeftStart(true)}
          onCopied={copied => {
            setCopiedVersion(copied.questionsVersion)
            setLeftStart(true)
          }}
        />
      )
  }

  const saveQuestions = (payload, values) => {
    if (!validateQuestions(values)) throw new SaveRejected(t('common:choiceQuestionError'))
    return updateQuestions.mutateAsync(payload)
  }

  const handlePublicityToggle = (question, isPublic) => savePublicity({ questionId: question.id, isPublic })

  return (
    <Box key={`${survey.id}-${copiedVersion}`} ref={focusAfterStart} tabIndex={-1}>
      <QuestionEditor
        initialValues={initialValues}
        questionsVersion={survey.questionsVersion}
        saveQuestions={saveQuestions}
        handlePublicityToggle={handlePublicityToggle}
        groupingQuestionSettings
        movableGroupingQuestion
        singleCard
        withFollowUps
        groups={[]}
      />
    </Box>
  )
}

export default EditQuestions
