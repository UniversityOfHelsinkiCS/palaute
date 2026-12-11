import type { LocalizedString } from './common'

export type QuestionType = 'TEXT' | 'LIKERT' | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'OPEN'

export type QuestionSecondaryType = 'WORKLOAD' | 'GROUPING' | 'OTHER' | null

export type QuestionData = TextSectionData | AnswerableQuestionData

export type TextSectionData = {
  content: LocalizedString
}

export type AnswerableQuestionData = {
  label: LocalizedString
  // Short version of the label, shown instead of the full label in narrow contexts
  // such as the course summary table headers. Falls back to `label` when not set.
  shortLabel?: LocalizedString
  description?: LocalizedString
  options?: QuestionOption[]
}

export type QuestionOption = {
  id: string
  label: LocalizedString
}

// A follow-up is shown when its parent is shown and the parent's answer includes any of the options
export type QuestionCondition = {
  questionId: number
  optionIds: string[]
}

// Non-discriminated base — used where the Sequelize model (type: QuestionType) must be assignable
export type QuestionBase = {
  id: number
  type: QuestionType
  secondaryType: QuestionSecondaryType
  required: boolean
  data: QuestionData
  condition?: QuestionCondition | null
}

// Discriminated union — use in client code for narrowing by type
export type Question = {
  id: number
  secondaryType: QuestionSecondaryType
  required: boolean
  condition?: QuestionCondition | null
} & (
  | {
      type: Exclude<QuestionType, 'TEXT'>
      data: AnswerableQuestionData
    }
  | {
      type: 'TEXT'
      data: TextSectionData
    }
)

export type QuestionAnswer = {
  questionId: number
  data: string | string[]
  hidden?: boolean
}
