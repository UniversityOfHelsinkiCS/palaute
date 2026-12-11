import type { QuestionCondition } from './types/question'

type ConditionalQuestion = { id: number; condition?: QuestionCondition | null }

// A Likert answer is its value on the scale, 0 being "don't know"
export const LIKERT_VALUES = ['1', '2', '3', '4', '5', '0']

const PARENT_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'LIKERT']

export const canHaveFollowUps = (question: { type: string }) => PARENT_TYPES.includes(question.type)

/** The answers a follow-up of this question can depend on: its option ids, or its Likert values */
export const getConditionValues = (question: { type: string; data?: object | null }): string[] => {
  if (question.type === 'LIKERT') return LIKERT_VALUES
  const options = question.data && 'options' in question.data ? question.data.options : undefined
  return Array.isArray(options) ? options.map((option: { id: string }) => option.id) : []
}

export type AnswerValue = string | string[] | undefined

/** Ids of the questions shown with these answers. A parent comes before its follow-ups. */
export const getVisibleQuestionIds = (
  questions: ConditionalQuestion[],
  getAnswer: (questionId: number) => AnswerValue
): Set<number> => {
  const visible = new Set<number>()

  for (const { id, condition } of questions) {
    if (!condition) {
      visible.add(id)
    } else if (visible.has(condition.questionId)) {
      const chosen = [getAnswer(condition.questionId) ?? []].flat()
      if (condition.optionIds.some(optionId => chosen.includes(optionId))) visible.add(id)
    }
  }

  return visible
}

/** How many respondents were shown a follow-up: those whose answer to the parent includes any of its options */
export const countShown = (condition: QuestionCondition, parentAnswers: AnswerValue[]) =>
  parentAnswers.filter(answer => [answer ?? []].flat().some(id => condition.optionIds.includes(id))).length
