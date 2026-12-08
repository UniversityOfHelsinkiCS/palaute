import { Box, Typography, Chip } from '@mui/material'
import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useTranslationContext } from '../../../../../util/translationContext'
import getAnswersByQuestionId from './getAnswersByQuestionId'
import QuestionItem from './QuestionItem'

const QuestionSection = ({ title, count, inTabPanel, children, ...props }) => (
  <Box my="3rem" display="flex" flexDirection="column" rowGap="1rem" {...props}>
    <Typography
      component={inTabPanel ? 'h4' : 'h2'}
      variant={inTabPanel ? 'subtitle1' : 'h6'}
      sx={{ fontWeight: 'medium', display: 'flex', gap: 2, alignItems: 'center' }}
    >
      {title}
      <Chip label={count} variant="outlined" size="small" />
    </Typography>
    {children}
  </Box>
)

const INCLUDED_TYPES = ['MULTIPLE_CHOICE', 'SINGLE_CHOICE', 'LIKERT', 'OPEN']

const getQuestionsWithFeedback = (questions, questionOrder, feedbacks) => {
  if (!questions) {
    return []
  }

  const feedbackDataByQuestionId = getAnswersByQuestionId(feedbacks)

  return questionOrder
    ? questionOrder
        .map(id => questions.find(q => q.id === id))
        .filter(q => INCLUDED_TYPES.includes(q?.type))
        .map(q => ({
          ...q,
          feedbacks: feedbackDataByQuestionId[q.id] ?? [],
        }))
    : questions
        .filter(q => INCLUDED_TYPES.includes(q?.type))
        .map(q => ({
          ...q,
          feedbacks: feedbackDataByQuestionId[q.id] ?? [],
        }))
}

const QuestionResults = React.memo(
  ({
    publicityConfigurableQuestionIds,
    publicQuestionIds,
    questions,
    questionOrder,
    feedbacks,
    isResponsibleTeacher,
    isOrganisationUser,
    isOpen,
    feedbackCount,
    setQuestionPublicity,
    openAnswerActions,
    showTable,
    inTabPanel = false,
  }) => {
    const { t } = useTranslation()
    const context = useTranslationContext()

    const questionsWithFeedbacks = useMemo(
      () => getQuestionsWithFeedback(questions, questionOrder, feedbacks),
      [questions, questionOrder, feedbacks]
    )

    const openQuestions = questionsWithFeedbacks.filter(
      q => q.type === 'OPEN' && (isOrganisationUser || isResponsibleTeacher || publicQuestionIds.includes(q.id))
    )

    const notOpenQuestions = questionsWithFeedbacks.filter(
      q => q.type !== 'OPEN' && (isOrganisationUser || isResponsibleTeacher || publicQuestionIds.includes(q.id))
    )

    return (
      <>
        <QuestionSection
          title={t('questionResults:multipleChoiceQuestions')}
          count={notOpenQuestions.length}
          inTabPanel={inTabPanel}
          data-testid={`feedback-target-results-multiple-choice-questions-${notOpenQuestions.length}`}
          sx={{
            '@media print': {
              pageBreakBefore: 'always',
            },
          }}
        >
          <Typography id="likert-explanation" variant="body2">
            {t('questionResults:multipleChoiceScale')}
          </Typography>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              // The cards per row follow the space the results have, not the screen width
              containerType: 'inline-size',
              '@media print': {
                mt: '1rem',
              },
            }}
          >
            {notOpenQuestions.map(q => (
              <Box
                key={q.id}
                sx={{
                  width: '100%',
                  padding: '0.5rem',
                  '@container (min-width: 560px)': { width: '50%' },
                  '@container (min-width: 940px)': { width: '33%' },
                  '@container (min-width: 1100px)': { width: '25%' },
                  '@media print': {
                    width: showTable ? '50%' : '33%',
                    pageBreakInside: 'avoid',
                    display: 'inline-block',
                  },
                }}
              >
                <QuestionItem
                  question={q}
                  publicQuestionIds={publicQuestionIds}
                  disabled={!publicityConfigurableQuestionIds?.includes(q.id)}
                  isResponsibleTeacher={isResponsibleTeacher}
                  feedbackCount={feedbackCount}
                  setQuestionPublicity={setQuestionPublicity}
                  openAnswerActions={openAnswerActions}
                  showTable={showTable}
                  inTabPanel={inTabPanel}
                />
              </Box>
            ))}
          </Box>
        </QuestionSection>

        {openQuestions.length > 0 && (
          <QuestionSection
            title={t('questionResults:openQuestions')}
            count={openQuestions.length}
            inTabPanel={inTabPanel}
            data-testid={`feedback-target-results-open-questions-${openQuestions.length}`}
            sx={{
              '@media print': {
                pageBreakBefore: 'always',
              },
            }}
          >
            {openQuestions.map((q, index) => (
              <Box
                key={q.id}
                sx={{
                  '@media print': {
                    mt: '1rem',
                    display: 'block',
                    pageBreakAfter: index < openQuestions.length - 1 ? 'always' : 'auto',
                  },
                }}
              >
                <QuestionItem
                  question={q}
                  publicQuestionIds={publicQuestionIds}
                  disabled={isOpen || !publicityConfigurableQuestionIds?.includes(q.id)}
                  disabledInfo={
                    isOpen && publicityConfigurableQuestionIds?.includes(q.id)
                      ? t('common:editableAfterClose', { context })
                      : undefined
                  }
                  isResponsibleTeacher={isResponsibleTeacher}
                  feedbackCount={feedbackCount}
                  setQuestionPublicity={setQuestionPublicity}
                  openAnswerActions={openAnswerActions}
                  inTabPanel={inTabPanel}
                />
              </Box>
            ))}
          </QuestionSection>
        )}
      </>
    )
  }
)

export default QuestionResults
