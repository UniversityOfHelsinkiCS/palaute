import type { WhereOptions } from 'sequelize'

import { StandaloneSurvey, StandaloneSurveyResponsibleUser, User } from '../../models'
import { ApplicationError } from '../../util/ApplicationError'

export const getAccess = (survey: StandaloneSurvey, user: User) => {
  const isAdmin = user.isAdmin ?? false
  const isResponsibleUser = (survey.responsibleUsers ?? []).some(ru => ru.userId === user.id)

  const canEditBeforeOpening = isAdmin || (isResponsibleUser && !survey.hasOpened())

  return {
    isAdmin,
    canManage: isAdmin || isResponsibleUser,
    canEditQuestions: canEditBeforeOpening,
    canEditOpensAt: canEditBeforeOpening,
    canDeleteAnswers: isAdmin,
  }
}

export const assertCanManage = (survey: StandaloneSurvey, user: User) => {
  const access = getAccess(survey, user)
  if (!access.canManage) throw ApplicationError.Forbidden('Must be a responsible user or admin')
  return access
}

/** The surveys `canManage` allows, as a query condition */
export const getManageableWhere = async (user: User): Promise<WhereOptions<StandaloneSurvey>> => {
  if (user.isAdmin) return {}

  const links = await StandaloneSurveyResponsibleUser.findAll({
    where: { userId: user.id },
    attributes: ['standaloneSurveyId'],
  })
  return { id: links.map(l => l.standaloneSurveyId) }
}
