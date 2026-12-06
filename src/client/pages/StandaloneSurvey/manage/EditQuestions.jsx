import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import QuestionEditor from '../../../components/QuestionEditor/QuestionEditor'
import { SaveRejected } from '../../../components/QuestionEditor/useQuestionSaving'
import { validateQuestions } from '../../../components/QuestionEditor/utils'
import useInteractiveMutation from '../../../hooks/useInteractiveMutation'
import { useSetQuestionPublicity, useUpdateQuestions } from '../api'
import CopyQuestionsButton from './CopyQuestionsButton'

const withPublicity = (survey, publicQuestionIds) =>
  survey.questions.map(q => ({ ...q, public: publicQuestionIds.includes(q.id) }))

const EditQuestions = ({ survey }) => {
  const { t } = useTranslation()
  const updateQuestions = useUpdateQuestions(survey.id)
  const setPublicity = useSetQuestionPublicity(survey.id)
  const savePublicity = useInteractiveMutation(publicity => setPublicity.mutateAsync(publicity))
  // The editor reads its initial values once, so it's remounted to show copied questions
  const [copiedVersion, setCopiedVersion] = useState(0)

  const initialValues = useMemo(
    () => ({
      questions: withPublicity(survey, survey.publicQuestionIds).map(q => ({
        ...q,
        editable: true,
        publicityConfigurable: q.secondaryType !== 'GROUPING',
      })),
      groupingQuestion: null,
    }),
    [survey]
  )

  // The copied survey reaches this page a moment after the copy resolves
  if (survey.questionsVersion < copiedVersion) return null

  const saveQuestions = (payload, values) => {
    if (!validateQuestions(values)) throw new SaveRejected(t('common:choiceQuestionError'))
    return updateQuestions.mutateAsync(payload)
  }

  const handlePublicityToggle = (question, isPublic) => savePublicity({ questionId: question.id, isPublic })

  return (
    <QuestionEditor
      key={`${survey.id}-${copiedVersion}`}
      initialValues={initialValues}
      questionsVersion={survey.questionsVersion}
      saveQuestions={saveQuestions}
      handlePublicityToggle={handlePublicityToggle}
      groupingQuestionSettings
      movableGroupingQuestion
      groups={[]}
      actions={
        <CopyQuestionsButton surveyId={survey.id} onCopied={copied => setCopiedVersion(copied.questionsVersion)} />
      }
    />
  )
}

export default EditQuestions
