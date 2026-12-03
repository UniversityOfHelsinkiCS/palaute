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

    for (const [position, { question: sourceQuestion, visibility }] of sourceQuestions.entries()) {
      const { type, secondaryType, required, data } = sourceQuestion!
      const isGrouping = secondaryType === 'GROUPING'
      const question = await Question.create(
        { type, secondaryType: isGrouping ? 'GROUPING' : null, required, data: _.cloneDeep(data) },
        { transaction }
      )
      // Open answers can be published only after closing
      const copiedVisibility: StandaloneQuestionVisibility = type === 'OPEN' || isGrouping ? 'PRIVATE' : visibility
      await StandaloneSurveyQuestion.create(
        { standaloneSurveyId: survey.id, questionId: question.id, position, visibility: copiedVisibility },
        { transaction }
      )
    }

    locked.questionsVersion += 1
    await locked.save({ transaction })
  })

  await logAfterSave(() =>
    createLog(survey.id, user, {
      copiedQuestions: { from: { id: source.id, name: source.name }, count: sourceQuestions.length },
    })
  )
}
