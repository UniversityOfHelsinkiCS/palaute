import type { QuestionCondition } from '@common/types/question'

import { canHaveFollowUps, getConditionValues } from '../../common/questionConditions'
import { ApplicationError } from './ApplicationError'

type SavedQuestion = {
  id: number
  type: string
  secondaryType?: string | null
  data: object
  condition?: QuestionCondition | null
}

/** Follow-ups come right after their parent: a choice or Likert question that isn't a follow-up itself */
export const validateConditions = (questions: SavedQuestion[]) => {
  let parent: SavedQuestion | undefined

  for (const question of questions) {
    const { condition } = question

    if (!condition) {
      parent = question
      continue
    }

    if (!parent || condition.questionId !== parent.id) {
      throw ApplicationError.BadRequest('A follow-up question must come right after its parent')
    }
    if (!canHaveFollowUps(parent)) {
      throw ApplicationError.BadRequest('Only choice and Likert questions can have follow-up questions')
    }
    if (question.secondaryType === 'GROUPING') {
      throw ApplicationError.BadRequest('The grouping question cannot be a follow-up question')
    }
    const values = getConditionValues(parent)
    if (condition.optionIds.length === 0 || condition.optionIds.some(id => !values.includes(id))) {
      throw ApplicationError.BadRequest('A follow-up question must depend on options of its parent')
    }
  }
}
