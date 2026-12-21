import type { QuestionOption } from './types/question'

type QuestionWithOptions = {
  data?: { options?: QuestionOption[] } | object | null
}

/**
 * Get the option that the mean of a single choice question, such as the workload question, rounds to.
 * The options are in the order of their values: the first option is 1, the second 2 and so on.
 */
export const getMeanOption = (mean: number, question?: QuestionWithOptions | null): QuestionOption | null => {
  const options = question?.data && 'options' in question.data ? question.data.options : undefined
  if (!options?.length) return null

  const index = Math.max(0, Math.min(Math.round(mean) - 1, options.length - 1))

  return options[index]
}
