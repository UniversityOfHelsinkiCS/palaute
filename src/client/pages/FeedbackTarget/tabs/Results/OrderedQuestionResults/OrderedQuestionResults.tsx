import type { Question } from '@common/types/question'
import type { ReactNode } from 'react'

import { Box } from '@mui/material'
import { useMemo } from 'react'

import type { OpenAnswerActions } from './OpenAnswers'
import type { PublicitySettings } from './QuestionPublicity'

import { buildBlocks, type ResultBlock } from './blocks'
import ChoiceResults from './ChoiceResults'
import { FollowUpGroup, FollowUpGroups } from './FollowUpGroup'
import { BLOCK_CLASS, FOLLOW_UP_CLASS, MAX_WIDTH } from './layout'
import LikertAnswerTable from './LikertAnswerTable'
import LikertTable from './LikertTable'
import OpenAnswers from './OpenAnswers'
import QuestionBlock from './QuestionBlock'
import TextSection from './TextSection'

type OrderedQuestionResultsProps = {
  questions: Question[]
  questionOrder?: number[]
  feedbacks: Parameters<typeof buildBlocks>[0]['feedbacks']
  publicQuestionIds: number[]
  publicityConfigurableQuestionIds?: number[]
  isResponsibleTeacher: boolean
  isOrganisationUser: boolean
  isOpen: boolean
  feedbackCount: number
  setQuestionPublicity: (questionId: number, isPublic: boolean) => Promise<unknown>
  openAnswerActions?: OpenAnswerActions
  showTable: boolean
  baseHeadingLevel?: number
}

const OrderedQuestionResults = ({
  questions,
  questionOrder,
  feedbacks,
  publicQuestionIds,
  publicityConfigurableQuestionIds,
  isResponsibleTeacher,
  isOrganisationUser,
  isOpen,
  feedbackCount,
  setQuestionPublicity,
  openAnswerActions,
  showTable,
  baseHeadingLevel = 2,
}: OrderedQuestionResultsProps) => {
  const canSeeAll = isResponsibleTeacher || isOrganisationUser

  const blocks = useMemo(
    () =>
      buildBlocks({
        questions,
        questionOrder,
        feedbacks,
        isVisible: question => canSeeAll || publicQuestionIds.includes(question.id),
      }),
    [questions, questionOrder, feedbacks, canSeeAll, publicQuestionIds]
  )

  const publicity: PublicitySettings | undefined = isResponsibleTeacher
    ? { publicQuestionIds, configurableQuestionIds: publicityConfigurableQuestionIds, isOpen, setQuestionPublicity }
    : undefined

  const renderBlock = (block: Exclude<ResultBlock, { type: 'FOLLOW_UP' }>): ReactNode => {
    if (block.type === 'TEXT') {
      return <TextSection key={block.key} question={block.question} />
    }

    // A follow-up's answers are out of the respondents it was shown to
    const count = block.shownCount ?? feedbackCount

    if (block.type === 'LIKERT' && showTable) {
      return block.questions.map(question => (
        <QuestionBlock
          key={question.id}
          question={question}
          headingLevel={baseHeadingLevel}
          feedbackCount={count}
          isPublic={publicQuestionIds.includes(question.id)}
          publicity={publicity}
        >
          <LikertAnswerTable question={question} feedbackCount={count} />
        </QuestionBlock>
      ))
    }

    if (block.type === 'LIKERT') {
      return (
        <LikertTable
          key={block.key}
          questions={block.questions}
          headingLevel={baseHeadingLevel}
          feedbackCount={count}
          publicQuestionIds={publicQuestionIds}
          publicity={publicity}
        />
      )
    }

    const { question } = block

    return (
      <QuestionBlock
        key={block.key}
        question={question}
        headingLevel={baseHeadingLevel}
        feedbackCount={count}
        isPublic={publicQuestionIds.includes(question.id)}
        publicity={publicity}
      >
        {block.type === 'OPEN' ? (
          <OpenAnswers question={question} openAnswerActions={openAnswerActions} peek={!showTable} />
        ) : (
          <ChoiceResults question={question} feedbackCount={count} showTable={showTable} />
        )}
      </QuestionBlock>
    )
  }

  // The follow-up groups of a question are listed together under it
  const renderBlocks = (list: ResultBlock[]): ReactNode[] =>
    list.flatMap((block, index) => {
      if (block.type !== 'FOLLOW_UP') return renderBlock(block)
      if (list[index - 1]?.type === 'FOLLOW_UP') return []

      const groups = []
      for (let i = index; list[i]?.type === 'FOLLOW_UP'; i += 1) groups.push(list[i] as typeof block)
      return (
        <FollowUpGroups key={block.key}>
          {groups.map(group => (
            <FollowUpGroup
              key={group.key}
              parent={group.parent}
              condition={group.condition}
              shownCount={group.shownCount}
            >
              {renderBlocks(group.blocks)}
            </FollowUpGroup>
          ))}
        </FollowUpGroups>
      )
    })

  return (
    <Box
      data-testid="ordered-question-results"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        rowGap: 3,
        mt: 3,
        maxWidth: MAX_WIDTH,
        // A text section keeps no line above it, so that it stays with the questions under it
        [`& > .${BLOCK_CLASS} + :not(.${FOLLOW_UP_CLASS})`]: { borderTop: '1px solid', borderColor: 'divider', pt: 3 },
      }}
    >
      {renderBlocks(blocks)}
    </Box>
  )
}

export default OrderedQuestionResults
