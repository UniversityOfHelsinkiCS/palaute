import type { Transaction } from 'sequelize'

import _ from 'lodash'

import type { StandaloneQuestionVisibility } from '../../models/standaloneSurveyQuestion'

import { sequelize } from '../../db/dbConnection'
import { Question, StandaloneSurvey, StandaloneSurveyQuestion, User } from '../../models'
import { ApplicationError } from '../../util/ApplicationError'
import { logAfterSave } from '../questions/saveQuestions'
import { assertCanManage, getAccess, getManageableWhere } from './access'
import { createLog } from './logs'

/** Surveys the user may copy questions from: the ones they manage that have questions */
export const getCopySources = async (user: User) => {
  const surveys = await StandaloneSurvey.findAll({
    where: await getManageableWhere(user),
    attributes: ['id', 'name', 'opensAt', 'closesAt'],
    order: [['opensAt', 'DESC']],
  })

  const rows = (await StandaloneSurveyQuestion.findAll({
    where: { standaloneSurveyId: surveys.map(s => s.id) },
    attributes: ['standaloneSurveyId', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
    group: ['standaloneSurveyId'],
    raw: true,
  })) as unknown as { standaloneSurveyId: number; count: string }[]
  const counts = Object.fromEntries(rows.map(r => [r.standaloneSurveyId, Number(r.count)]))

  return surveys
    .filter(s => counts[s.id] > 0)
    .map(s => ({ id: s.id, name: s.name, opensAt: s.opensAt, closesAt: s.closesAt, questionCount: counts[s.id] }))
}

/** Creates copies of the source's questions in a survey that has none */
export const insertQuestionCopies = async (surveyId: number, source: StandaloneSurvey, transaction: Transaction) => {
  const copyIds: Record<number, number> = {}
  const copiedVisibilities: Record<number, StandaloneQuestionVisibility> = {}

  for (const [position, { question: sourceQuestion, visibility }] of (source.surveyQuestions ?? []).entries()) {
    const { id: sourceId, type, secondaryType, required, data, condition } = sourceQuestion!
    const isGrouping = secondaryType === 'GROUPING'
    // A parent comes before its follow-ups, so its copy exists already
    const copiedCondition = condition && { ...condition, questionId: copyIds[condition.questionId] }
    const question = await Question.create(
      {
        type,
        secondaryType: isGrouping ? 'GROUPING' : null,
        required,
        data: _.cloneDeep(data),
        condition: copiedCondition,
      },
      { transaction }
    )
    copyIds[sourceId] = question.id

    // Open answers can be published only after closing
    const privateParent = copiedCondition && copiedVisibilities[copiedCondition.questionId] !== 'PUBLIC'
    const copiedVisibility: StandaloneQuestionVisibility =
      type === 'OPEN' || isGrouping || privateParent ? 'PRIVATE' : visibility
    copiedVisibilities[question.id] = copiedVisibility
    await StandaloneSurveyQuestion.create(
      { standaloneSurveyId: surveyId, questionId: question.id, position, visibility: copiedVisibility },
      { transaction }
    )
  }
}

export const getCopyLog = (source: StandaloneSurvey) => ({
  copiedQuestions: { from: { id: source.id, name: source.name }, count: source.surveyQuestions?.length ?? 0 },
})

/** Copies the source's questions into a survey that has none */
export const copyQuestions = async (survey: StandaloneSurvey, source: StandaloneSurvey, user: User) => {
  if (!getAccess(survey, user).canEditQuestions) {
    throw ApplicationError.Forbidden('Questions cannot be changed once the survey has opened')
  }
  assertCanManage(source, user)

  const sourceQuestions = source.surveyQuestions ?? []
  if (sourceQuestions.length === 0) throw ApplicationError.BadRequest('The source survey has no questions')

  await sequelize.transaction(async transaction => {
    const locked = await StandaloneSurvey.findByPk(survey.id, { lock: transaction.LOCK.UPDATE, transaction })
    if (!locked) throw ApplicationError.NotFound('Survey not found')

    const existingCount = await StandaloneSurveyQuestion.count({
      where: { standaloneSurveyId: survey.id },
      transaction,
    })
    if (existingCount > 0) throw ApplicationError.Conflict('Questions can be copied only into a survey without any')

    await insertQuestionCopies(survey.id, source, transaction)

    locked.questionsVersion += 1
    await locked.save({ transaction })
  })

  await logAfterSave(() => createLog(survey.id, user, getCopyLog(source)))
}
