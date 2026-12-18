import type { Question, QuestionCondition } from '@common/types/question'

import { countShown } from '@common/questionConditions'

import type { GroupedAnswer } from '../QuestionResults/getAnswersByQuestionId'

import getAnswersByQuestionId from '../QuestionResults/getAnswersByQuestionId'

export type TextQuestion = Extract<Question, { type: 'TEXT' }>

export type ResultQuestion = Exclude<Question, { type: 'TEXT' }> & { feedbacks: GroupedAnswer[] }

// shownCount: how many respondents were shown a follow-up, unknown when its parent's answers aren't visible
export type ResultBlock =
  | { type: 'TEXT'; key: string; question: TextQuestion }
  | { type: 'LIKERT'; key: string; questions: ResultQuestion[]; shownCount?: number }
  | { type: 'CHOICE' | 'OPEN'; key: string; question: ResultQuestion; shownCount?: number }
  | {
      type: 'FOLLOW_UP'
      key: string
      parent: Question
      condition: QuestionCondition
      shownCount?: number
      blocks: ResultBlock[]
    }

const sameCondition = (a: QuestionCondition, b: QuestionCondition) =>
  a.questionId === b.questionId &&
  a.optionIds.length === b.optionIds.length &&
  a.optionIds.every(id => b.optionIds.includes(id))

type Options = {
  questions: Question[] | undefined
  questionOrder?: number[]
  feedbacks: Parameters<typeof getAnswersByQuestionId>[0]
  isVisible: (question: Question) => boolean
}

export const buildBlocks = ({ questions, questionOrder, feedbacks, isVisible }: Options): ResultBlock[] => {
  const answersByQuestionId = getAnswersByQuestionId(feedbacks)
  const ordered = questionOrder
    ? questionOrder.map(id => questions?.find(q => q.id === id)).filter(q => q !== undefined)
    : (questions ?? [])

  const blocks: ResultBlock[] = []
  // The current parent's follow-ups, one group per condition however they are ordered in the survey
  let groups: Extract<ResultBlock, { type: 'FOLLOW_UP' }>[] = []
  let target = blocks

  for (const question of ordered) {
    if (question.type === 'TEXT') {
      blocks.push({ type: 'TEXT', key: `text-${question.id}`, question })
      target = blocks
      groups = []
    } else if (isVisible(question)) {
      const withFeedbacks = { ...question, feedbacks: answersByQuestionId[question.id] ?? [] }
      const { condition } = question
      let shownCount: number | undefined

      if (condition) {
        const parent = ordered.find(q => q.id === condition.questionId)
        if (parent && isVisible(parent)) {
          shownCount = countShown(
            condition,
            (answersByQuestionId[parent.id] ?? []).map(answer => answer.data)
          )
        }
        const existing = groups.find(group => sameCondition(group.condition, condition))
        if (existing) {
          target = existing.blocks
        } else if (parent) {
          const group: Extract<ResultBlock, { type: 'FOLLOW_UP' }> = {
            type: 'FOLLOW_UP',
            key: `follow-up-${question.id}`,
            parent,
            condition,
            shownCount,
            blocks: [],
          }
          blocks.push(group)
          groups.push(group)
          target = group.blocks
        } else {
          target = blocks
        }
      } else {
        target = blocks
        groups = []
      }
      const previous = target.at(-1)
      // A follow-up heading names only the answers, so a parent gets a table of its own to refer to
      const hasFollowUps = ordered.some(q => q.condition?.questionId === question.id && isVisible(q))

      if (question.type !== 'LIKERT') {
        target.push({
          type: question.type === 'OPEN' ? 'OPEN' : 'CHOICE',
          key: `question-${question.id}`,
          question: withFeedbacks,
          shownCount,
        })
      } else if (previous?.type === 'LIKERT' && !hasFollowUps) {
        previous.questions.push(withFeedbacks)
      } else {
        target.push({ type: 'LIKERT', key: `likert-${question.id}`, questions: [withFeedbacks], shownCount })
      }
    }
  }

  return blocks
}
