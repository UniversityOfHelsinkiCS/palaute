import { getConditionValues } from '@common/questionConditions'
import { sortBy } from 'lodash-es'
import { v4 as uuidv4 } from 'uuid'

import { getLanguageValue } from '../../util/languageUtils'

const TEMP_ID = Symbol('tempId')

const createTranslationObject = () => ({
  fi: '',
  sv: '',
  en: '',
})

/**
 *
 * @param {string} type
 * @returns
 */
const createQuestionData = type => {
  switch (type) {
    case 'LIKERT':
      return {
        label: createTranslationObject(),
      }
    case 'MULTIPLE_CHOICE':
      return {
        label: createTranslationObject(),
        options: [],
      }
    case 'SINGLE_CHOICE':
      return {
        label: createTranslationObject(),
        options: [],
      }
    case 'OPEN':
      return {
        label: createTranslationObject(),
      }
    case 'TEXT':
      return {
        content: createTranslationObject(),
      }
    default:
      return null
  }
}

// The temporary ID wins, so a question keeps its identity when a save gives it an id
export const getQuestionId = question => (question ? (question[TEMP_ID] ?? question.id) : undefined)

export const getClientId = question => question?.[TEMP_ID]

// Shortens a question label without cutting in the middle of a word, unless the first word
// is already longer than the maximum length.
const truncateAtWordBoundary = (value, maxLength = 60) => {
  if (!value || value.length <= maxLength) return value

  const cut = value.slice(0, maxLength)
  const lastSpace = cut.lastIndexOf(' ')

  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trim()}…`
}

/**
 * The label shown to the user, shortened so that it can be used in confirmations and in the
 * accessible names of the buttons that act on the question.
 */
export const getQuestionLabel = (question, language) =>
  truncateAtWordBoundary(getLanguageValue(question?.data?.label ?? question?.data?.content, language))

/**
 * The label of a choice option, shortened like a question label so that it can be used in
 * the removal confirmation.
 */
export const getOptionLabel = (option, language) => truncateAtWordBoundary(getLanguageValue(option?.label, language))

/**
 *
 * @returns question data
 */
export const createQuestion = ({ type, data = createQuestionData(type), options = {} }) => ({
  [TEMP_ID]: uuidv4(),
  type,
  data,
  required: false,
  editable: true,
  public: type !== 'OPEN' && type !== 'TEXT',
  publicityConfigurable: type !== 'OPEN' && type !== 'TEXT',
  ...options,
})

export const copyQuestion = question => {
  const { id, ...rest } = question

  return {
    ...rest,
    [TEMP_ID]: uuidv4(),
  }
}

export const createOption = () => ({
  id: uuidv4(),
  label: createTranslationObject(),
})

// Follow-ups come right after their parent, the two make up a block that moves together
export const getFollowUpIndexes = (questions, index) => {
  const parentId = getQuestionId(questions[index])
  if (parentId === undefined) return []
  const indexes = []
  for (let i = index + 1; questions[i]?.condition?.questionId === parentId; i += 1) indexes.push(i)
  return indexes
}

const getBlockLength = (questions, index) => 1 + getFollowUpIndexes(questions, index).length

const getPreviousBlockStart = (questions, index) => {
  let start = index - 1
  while (start > 0 && questions[start].condition) start -= 1
  return start
}

export const questionCanMoveUp = (questions, index) => {
  if (index === 0) {
    return false
  }

  const previousQuestion = questions[getPreviousBlockStart(questions, index)]

  return previousQuestion?.editable ?? true
}

export const questionCanMoveDown = (questions, index) => {
  const nextIndex = index + getBlockLength(questions, index)
  if (nextIndex >= questions.length) {
    return false
  }

  return questions[nextIndex]?.editable ?? true
}

/** Moves a question and its follow-ups past the neighbouring question and its follow-ups */
export const moveBlock = (questions, index, direction) => {
  const [first, second] =
    direction < 0 ? [getPreviousBlockStart(questions, index), index] : [index, index + getBlockLength(questions, index)]
  const secondEnd = second + getBlockLength(questions, second)

  return [
    ...questions.slice(0, first),
    ...questions.slice(second, secondEnd),
    ...questions.slice(first, second),
    ...questions.slice(secondEnd),
  ]
}

export const isChoiceQuestion = question => question?.type === 'SINGLE_CHOICE' || question?.type === 'MULTIPLE_CHOICE'

export const createFollowUp = (parent, type, optionIds = []) =>
  createQuestion({
    type,
    options: {
      condition: { questionId: getQuestionId(parent), optionIds },
      public: Boolean(parent.public) && type !== 'OPEN',
    },
  })

export const conditionKey = condition => [...condition.optionIds].sort((a, b) => a.localeCompare(b)).join(' ')

/** The follow-ups that none of the options shows */
export const getOrphanedFollowUps = (followUps, optionIds) =>
  followUps.filter(followUp => !followUp.condition.optionIds.some(id => optionIds.includes(id)))

/** Whether two follow-ups depend on the same options of the same parent */
export const sameFollowUpGroup = (a, b) =>
  Boolean(a?.condition && b?.condition) &&
  a.condition.questionId === b.condition.questionId &&
  conditionKey(a.condition) === conditionKey(b.condition)

/** A parent's follow-ups grouped by condition, the groups in the order of the parent's options */
export const sortFollowUps = (questions, parentIndex) => {
  const indexes = getFollowUpIndexes(questions, parentIndex)
  const values = getConditionValues(questions[parentIndex])
  const rank = followUp => Math.min(...followUp.condition.optionIds.map(id => values.indexOf(id)).filter(i => i >= 0))

  const groups = new Map()
  for (const followUp of indexes.map(i => questions[i])) {
    const key = conditionKey(followUp.condition)
    groups.set(key, [...(groups.get(key) ?? []), followUp])
  }
  const sorted = [...groups.values()].sort((a, b) => rank(a[0]) - rank(b[0])).flat()

  return [...questions.slice(0, parentIndex + 1), ...sorted, ...questions.slice(parentIndex + 1 + indexes.length)]
}

export const sortAllFollowUps = questions =>
  questions.reduce((sorted, question, index) => (question.condition ? sorted : sortFollowUps(sorted, index)), questions)

/** Consecutive follow-ups of a parent with the same condition, as lists of their indexes */
export const getFollowUpGroups = (questions, parentIndex) =>
  getFollowUpIndexes(questions, parentIndex).reduce((groups, index) => {
    const last = groups.at(-1)
    if (last && sameFollowUpGroup(questions[last.at(-1)], questions[index])) last.push(index)
    else groups.push([index])
    return groups
  }, [])

// An option is empty when its label has no text in any language
export const isEmptyOption = option =>
  !Object.values(option?.label ?? {}).some(value => typeof value === 'string' && value.trim())

export const getEmptyOptions = question => (question?.data?.options ?? []).filter(isEmptyOption)

export const hasMissingOptions = question =>
  isChoiceQuestion(question) && (question.data?.options ?? []).every(isEmptyOption)

export const validateQuestions = ({ questions, groupingQuestion }) => {
  const editableQuestions = [...questions, groupingQuestion].filter(question => question?.editable)

  return !editableQuestions.some(q => hasMissingOptions(q) || q?.condition?.optionIds.length === 0)
}

export const copyQuestionsFromFeedbackTarget = feedbackTarget => {
  // A grouping question refers to the other course's groups
  const questions = (feedbackTarget.surveys?.teacherSurvey?.questions ?? []).filter(q => q.secondaryType !== 'GROUPING')

  return questions.map(q => ({
    ...copyQuestion(q),
    editable: true,
    public: false,
    publicityConfigurable: true,
  }))
}

export const getOrganisationSurveyCourseUnit = surveys => {
  if (!surveys || surveys.length === 0) return null

  return surveys[0]?.courseUnit ?? null
}

export const copyQuestionsFromUniversitySurvey = survey => {
  const questions = survey?.questions ?? []

  return questions.map(q => ({
    ...copyQuestion(q),
    editable: true,
    public: false,
    publicityConfigurable: true,
  }))
}

export const getSurveysWithQuestions = (surveys, fbtId) => {
  const surveysWithQuestions = (surveys ?? []).filter(
    s => s.surveys?.teacherSurvey?.questions?.length > 0 && s.id !== fbtId
  )
  return surveysWithQuestions
}

// Sorting order is alphabetical with two exceptions:
// The organisation(s) of the current feedback target is (are) at the top of the list
// The organisations that don't have any questions to copy are at the bottom of the list
export const sortOrganisations = (availableOrganisations, fbt, language) => {
  if (availableOrganisations.length === 0) return []

  const alphabeticallySortedOrgs = sortBy(availableOrganisations, org =>
    getLanguageValue(org.organisation.name, language)
  )

  const orgsWithSurveysWithQuestions = alphabeticallySortedOrgs.map(org => ({
    ...org,
    surveysWithQuestions: getSurveysWithQuestions(org.surveys, fbt.id),
  }))

  const orgsWithSurveys = orgsWithSurveysWithQuestions.filter(org => org.surveysWithQuestions.length > 0)
  const orgsWithoutSurveys = orgsWithSurveysWithQuestions.filter(org => org.surveysWithQuestions.length === 0)

  const fbtOrgCodes = fbt.courseUnit?.organisations?.map(org => org.code) ?? []

  const sortedOrgs = []
  const notFbtOrgsWithSurveys = []

  for (const org of orgsWithSurveys) {
    if (fbtOrgCodes.includes(org.organisation.code)) {
      sortedOrgs.push(org)
    } else {
      notFbtOrgsWithSurveys.push(org)
    }
  }

  sortedOrgs.push(...notFbtOrgsWithSurveys)
  sortedOrgs.push(...orgsWithoutSurveys)

  return sortedOrgs
}
