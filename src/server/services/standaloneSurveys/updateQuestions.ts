import type { QuestionType } from '@common/types/question'

import _ from 'lodash'

import type { StandaloneQuestionVisibility } from '../../models/standaloneSurveyQuestion'

import { sequelize } from '../../db/dbConnection'
import { Question, StandaloneSurvey, StandaloneSurveyQuestion, User } from '../../models'
import { ApplicationError } from '../../util/ApplicationError'
import { assertQuestionsVersion, logAfterSave, QuestionInput, saveQuestionList } from '../questions/saveQuestions'
import { getAccess } from './access'
import { createLog } from './logs'

const assertCanPublish = (survey: StandaloneSurvey, questionTypes: QuestionType[]) => {
  if (questionTypes.includes('OPEN') && !survey.isEnded()) {
    throw ApplicationError.Forbidden('Open answers can be published only after the survey has closed')
  }
}

// `public` only sets a new question's visibility, existing ones change it with setQuestionPublicity
export const updateQuestions = async (
  survey: StandaloneSurvey,
  questions: QuestionInput[],
  questionsVersion: number,
  user: User
) => {
  if (!getAccess(survey, user).canEditQuestions) {
    throw ApplicationError.Forbidden('Questions cannot be changed once the survey has opened')
  }

  const newQuestions = questions.filter(q => q.clientId)
  assertCanPublish(
    survey,
    newQuestions.flatMap(q => (q.public && q.type ? [q.type] : []))
  )

  const result = await sequelize.transaction(async transaction => {
    const locked = await StandaloneSurvey.findByPk(survey.id, { lock: transaction.LOCK.UPDATE, transaction })
    if (!locked) throw ApplicationError.NotFound('Survey not found')
    assertQuestionsVersion(locked, questionsVersion)

    const existing = await StandaloneSurveyQuestion.findAll({
      where: { standaloneSurveyId: survey.id },
      order: [['position', 'ASC']],
      transaction,
    })

    const saved = await saveQuestionList({
      currentIds: existing.map(sq => sq.questionId),
      questions,
      transaction,
    })

    if (saved.removedIds.length > 0) {
      await StandaloneSurveyQuestion.destroy({
        where: { standaloneSurveyId: survey.id, questionId: saved.removedIds },
        transaction,
      })
    }

    const existingById = _.keyBy(existing, 'questionId')
    const visibilityById: Record<number, StandaloneQuestionVisibility> = {}

    for (const [position, questionId] of saved.questionIds.entries()) {
      const input = newQuestions.find(q => saved.createdIds[q.clientId!] === questionId)
      const { condition } = saved.questions[position]
      // A follow-up of a private parent would reveal what the parent's respondents answered
      const privateParent = condition && visibilityById[condition.questionId] !== 'PUBLIC'

      if (input) {
        const visibility: StandaloneQuestionVisibility =
          input.public && input.secondaryType !== 'GROUPING' && !privateParent ? 'PUBLIC' : 'PRIVATE'
        await StandaloneSurveyQuestion.create(
          { standaloneSurveyId: survey.id, questionId, position, visibility },
          { transaction }
        )
        visibilityById[questionId] = visibility
      } else {
        const visibility = privateParent ? 'PRIVATE' : existingById[questionId].visibility
        await StandaloneSurveyQuestion.update(
          { position, visibility },
          { where: { standaloneSurveyId: survey.id, questionId }, transaction }
        )
        visibilityById[questionId] = visibility
      }
    }

    locked.questionsVersion += 1
    await locked.save({ transaction })

    return saved
  })

  const previousById = _.keyBy(survey.surveyQuestions ?? [], 'questionId')
  const logData: Record<string, unknown> = {}
  const [firstCreatedId] = result.newIds
  if (firstCreatedId) {
    const created = result.questions.find(q => q.id === firstCreatedId)
    logData.createQuestion = { ...created?.data, id: firstCreatedId }
  }
  const [firstRemovedId] = result.removedIds
  if (firstRemovedId) {
    logData.deleteQuestion = { ...previousById[firstRemovedId]?.question?.data, id: firstRemovedId }
  }

  await logAfterSave(() => createLog(survey.id, user, logData))

  return { createdIds: result.createdIds }
}

export const setQuestionPublicity = async (
  survey: StandaloneSurvey,
  questionId: number,
  isPublic: boolean,
  user: User
) => {
  const changed = await sequelize.transaction(async transaction => {
    // Locked as in updateQuestions, so that a follow-up it adds can't miss a parent made private here
    const locked = await StandaloneSurvey.findByPk(survey.id, { lock: transaction.LOCK.UPDATE, transaction })
    if (!locked) throw ApplicationError.NotFound('Survey not found')
    const surveyQuestions = await StandaloneSurveyQuestion.findAll({
      where: { standaloneSurveyId: survey.id },
      include: [{ model: Question, as: 'question' }],
      transaction,
    })

    const surveyQuestion = surveyQuestions.find(sq => sq.questionId === questionId)
    const question = surveyQuestion?.question
    if (!surveyQuestion || !question) throw ApplicationError.BadRequest('Question does not belong to this survey')
    if (question.secondaryType === 'GROUPING') {
      throw ApplicationError.Forbidden('Publicity of this question cannot be changed')
    }
    if (isPublic) assertCanPublish(survey, [question.type])

    const parent = question.condition && surveyQuestions.find(sq => sq.questionId === question.condition!.questionId)
    if (isPublic && parent && parent.visibility !== 'PUBLIC') {
      throw ApplicationError.Forbidden('A follow-up question can be public only if its parent is')
    }

    const visibility: StandaloneQuestionVisibility = isPublic ? 'PUBLIC' : 'PRIVATE'
    if (surveyQuestion.visibility === visibility) return []

    const publicFollowUps = isPublic
      ? []
      : surveyQuestions.filter(sq => sq.question?.condition?.questionId === questionId && sq.visibility === 'PUBLIC')
    const toChange = [surveyQuestion, ...publicFollowUps]

    await StandaloneSurveyQuestion.update({ visibility }, { where: { id: toChange.map(sq => sq.id) }, transaction })
    return toChange
  })
  if (changed.length === 0) return

  await logAfterSave(() =>
    createLog(survey.id, user, {
      [isPublic ? 'enabledPublicQuestions' : 'disabledPublicQuestions']: changed.map(sq => ({
        id: sq.questionId,
        data: sq.question?.data,
      })),
    })
  )
}
