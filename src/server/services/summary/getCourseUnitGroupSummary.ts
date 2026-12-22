import _ from 'lodash'
import { Op } from 'sequelize'

import type { SummaryAttributes } from '../../models/summary'

import {
  CourseUnit,
  FeedbackTarget,
  CourseRealisation,
  CourseRealisationsOrganisation,
  CourseUnitsOrganisation,
  UserFeedbackTarget,
  User,
} from '../../models'
import { Survey } from '../../models/survey'
import { ApplicationError } from '../../util/ApplicationError'
import { getUserOrganisationAccess } from '../organisationAccess/organisationAccess'
import { getAllUniversitySurveys } from '../surveys'
import { sumSummaries, getScopedSummary, orderByTeachingInPeriod, deleteHiddenCount } from './utils'

type GetCourseUnitGroupSummaryParams = {
  user: User
  courseCode: string
  startDate: string
  endDate: string
  allTime?: boolean
}

export const getCourseUnitGroupSummaries = async ({
  user,
  courseCode,
  startDate,
  endDate,
  allTime,
}: GetCourseUnitGroupSummaryParams) => {
  const orgAccess = await getUserOrganisationAccess(user)
  const scopedSummary = getScopedSummary({ startDate, endDate, allTime })

  // Early exit for students, "DOS prevention" :D
  // Any teacher gets past this. Access to each feedback target is checked below.
  if (!user.isAdmin && orgAccess.length === 0 && !(await user.isTeacher()))
    throw ApplicationError.Forbidden('No access')

  // The course code may have changed over time. Get all course units of the group, so that the summary
  // is the same as in the organisation's listing no matter which of the course codes is requested.
  const requestedCourseUnits = await CourseUnit.findAll({
    attributes: ['groupId'],
    where: { courseCode },
  })
  const groupIds = _.uniq(requestedCourseUnits.map(cu => cu.groupId).filter(Boolean))

  const courseUnits = await CourseUnit.findAll({
    where: {
      // Group id is nullable, so the course code is needed as well
      [Op.or]: [{ courseCode }, { groupId: groupIds }],
    },
    include: [
      {
        model: CourseUnitsOrganisation,
        as: 'courseUnitsOrganisations',
        attributes: ['organisationId'],
      },
      {
        model: FeedbackTarget,
        as: 'feedbackTargets',
        attributes: ['id', 'feedbackResponse', 'feedbackResponseEmailSent', 'closesAt', 'opensAt'],
        separate: true,
        where: {
          userCreated: false,
        },
        include: [
          {
            model: CourseUnit,
            as: 'courseUnit',
            attributes: ['courseCode'],
          },
          {
            model: CourseRealisation,
            as: 'courseRealisation',
            required: true,
            include: [
              {
                model: CourseRealisationsOrganisation,
                as: 'courseRealisationsOrganisations',
                attributes: ['organisationId'],
              },
            ],
          },
          {
            model: scopedSummary,
            as: 'summary',
            required: true,
          },
          {
            model: UserFeedbackTarget.scope('teachers'),
            attributes: ['userId', 'accessStatus', 'isAdministrativePerson'],
            as: 'userFeedbackTargets',
            include: [
              {
                model: User,
                attributes: ['id', 'firstName', 'lastName', 'email'],
                as: 'user',
              },
            ],
          },
        ],
      },
    ],
  })

  if (!courseUnits?.length) {
    return null
  }

  const feedbackTargets = courseUnits.flatMap(cu => cu.feedbackTargets ?? [])
  const cuOrgIds = courseUnits.flatMap(cu => cu.courseUnitsOrganisations?.map(cuo => cuo.organisationId))
  const curOrgIds = courseUnits.flatMap(cu =>
    cu.feedbackTargets?.flatMap(
      fbt => fbt.courseRealisation?.courseRealisationsOrganisations?.map(curo => curo.organisationId) ?? []
    )
  )
  const allOrgIds = cuOrgIds.concat(curOrgIds)

  const accessibleOrgIds = new Set(orgAccess.map(o => o.organisation.id))
  const hasOrgAccess = allOrgIds.some(id => accessibleOrgIds.has(id))

  // The organisations of each feedback target: those of its course unit and of its course realisation
  const orgIdsByFeedbackTargetId = new Map(
    courseUnits.flatMap(cu =>
      (cu.feedbackTargets ?? []).map((fbt): [FeedbackTarget['id'], string[]] => [
        fbt.id,
        (cu.courseUnitsOrganisations ?? [])
          .map(cuo => cuo.organisationId)
          .concat(fbt.courseRealisation?.courseRealisationsOrganisations?.map(curo => curo.organisationId) ?? []),
      ])
    )
  )
  const getFeedbackTargetOrgIds = (fbt: FeedbackTarget) => orgIdsByFeedbackTargetId.get(fbt.id) ?? []

  // The course units of the group may belong to different organisations, e.g. when the course code changed,
  // so organisation access is checked for each feedback target. In addition, the user sees the feedback targets
  // where they are a responsible teacher, teacher, or administrative person.
  const visibleFeedbackTargets = feedbackTargets.filter(fbt => {
    if (user.isAdmin) return true

    if (getFeedbackTargetOrgIds(fbt).some(id => accessibleOrgIds.has(id))) return true

    return fbt.userFeedbackTargets?.some(
      ufbt => ufbt.userId === user.id && (ufbt.hasTeacherAccess() || ufbt.isAdministrativePerson)
    )
  })

  // Without organisation access, the user must teach some of the feedback targets in the period. Otherwise
  // there is nothing to show, the same as when the course unit has no feedback targets in the period.
  if (!user.isAdmin && !hasOrgAccess && visibleFeedbackTargets.length === 0) {
    return null
  }

  const visibleFeedbackTargetIds = new Set(visibleFeedbackTargets.map(fbt => fbt.id))
  const orderedFeedbackTargets = _.orderBy(feedbackTargets, fbt => fbt.courseRealisation?.startDate, 'desc')

  type SurveyGroup = {
    survey: Survey | null
    summary: SummaryAttributes | undefined
    feedbackTargets: FeedbackTarget[]
    hasHiddenFeedbackTargets: boolean
    courseCode: string
    otherCourseCodes: string[]
  }

  // Feedback targets that have not opened yet are not counted in the totals
  const isOpened = (fbt: FeedbackTarget) => fbt.opensAt <= new Date()

  // The course unit representing the whole group, e.g. for its name. The feedback targets here are those of
  // the period, so like in the organisation's summary, a course unit taught in the period is preferred.
  // Not opened ones are not counted, the same as in the course unit's own summary that is used there.
  const orderedCourseUnits = orderByTeachingInPeriod(
    courseUnits,
    cu => (cu.feedbackTargets ?? []).some(isOpened),
    allTime ? undefined : { startDate, endDate }
  )
  const [shownCourseUnit] = orderedCourseUnits
  const groupCourseCodes = _.uniq(orderedCourseUnits.map(cu => cu.courseCode))

  // The course codes of the given feedback targets, the code of the most recent course realisation first.
  // On the same start date, the code of the course unit that is first in the validity order comes first.
  const getCourseCodes = (fbts: FeedbackTarget[]) => {
    const realisations = fbts
      .map(fbt => ({
        courseCode: fbt.courseUnit?.courseCode,
        startTime: new Date(fbt.courseRealisation?.startDate ?? 0).getTime(),
      }))
      .filter((r): r is { courseCode: string; startTime: number } => Boolean(r.courseCode))

    return _.uniq(
      _.orderBy(realisations, [r => r.startTime, r => groupCourseCodes.indexOf(r.courseCode)], ['desc', 'asc']).map(
        r => r.courseCode
      )
    )
  }

  const summarizeFeedbackTargets = (fbts: FeedbackTarget[]) =>
    sumSummaries(
      fbts
        .filter(isOpened)
        .map(fbt => fbt.summary)
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
    )

  // The total of a survey group covers the whole course unit group, including the feedback targets the user has
  // no access to, so that it is the same as the course unit's row in the organisation's and the teacher's summary.
  // Those show the total whenever they show the row, so it is shown here to users with access to an organisation
  // of the group and to users who see some of its feedback targets. Only the feedback targets themselves are
  // limited by access.
  const makeSurveyGroup = (
    survey: Survey | null,
    fbts: FeedbackTarget[],
    storedSummary?: SummaryAttributes
  ): SurveyGroup => {
    const visible = fbts.filter(fbt => visibleFeedbackTargetIds.has(fbt.id))
    const showTotal = user.isAdmin || hasOrgAccess || visible.length > 0
    const totalFeedbackTargets = showTotal ? fbts : visible

    // A survey group has its own course codes, because the code may have changed at the same time as the
    // university level questions.
    // These are the ones the user sees and the ones in the totals.
    const surveyGroupCourseCodes = getCourseCodes(
      totalFeedbackTargets.filter(fbt => visibleFeedbackTargetIds.has(fbt.id) || isOpened(fbt))
    )
    const allCourseCodes = surveyGroupCourseCodes.length > 0 ? surveyGroupCourseCodes : groupCourseCodes
    // The shown code is taken from the feedback targets the user sees, so that it matches the rows below it.
    // Only when the user sees none of them, it is taken from the ones in the totals.
    const [courseCode = allCourseCodes[0]] = getCourseCodes(visible)
    const otherCourseCodes = allCourseCodes.filter(code => code !== courseCode)

    return {
      courseCode,
      otherCourseCodes,
      survey,
      feedbackTargets: visible,
      summary: showTotal && storedSummary ? storedSummary : summarizeFeedbackTargets(totalFeedbackTargets),
      hasHiddenFeedbackTargets: totalFeedbackTargets.some(
        fbt => isOpened(fbt) && !visibleFeedbackTargetIds.has(fbt.id)
      ),
    }
  }

  // grouping the feedback targets by the university survey they correspond to (only in allTime mode)
  let surveyGroups: SurveyGroup[]

  if (allTime) {
    const allSurveys = await getAllUniversitySurveys()
    const surveysAsc = [...allSurveys].sort((a, b) => {
      if (a.validFrom === null) return -1
      if (b.validFrom === null) return 1
      return a.validFrom.getTime() - b.validFrom.getTime()
    })

    const getEffectiveSurvey = (fbt: FeedbackTarget) => {
      if (!fbt.opensAt) return surveysAsc[0]
      const opensAt = new Date(fbt.opensAt)
      let result = surveysAsc[0]
      for (const survey of surveysAsc) {
        if (survey.validFrom === null || survey.validFrom.getTime() <= opensAt.getTime()) {
          result = survey
        }
      }
      return result
    }

    const groupsMap = new Map<number, { survey: Survey; feedbackTargets: FeedbackTarget[] }>()
    for (const fbt of orderedFeedbackTargets) {
      const survey = getEffectiveSurvey(fbt)
      if (!survey) continue
      if (!groupsMap.has(survey.id)) groupsMap.set(survey.id, { survey, feedbackTargets: [] })
      groupsMap.get(survey.id).feedbackTargets.push(fbt)
    }

    // Return groups in validFrom DESC NULLS LAST order (newest first), matching allSurveys order.
    surveyGroups = allSurveys
      .filter(s => groupsMap.has(s.id))
      .map(s => {
        const g = groupsMap.get(s.id)
        return makeSurveyGroup(g.survey, g.feedbackTargets)
      })
      // Leave out the survey groups that would have nothing to show to the user
      .filter(g => g.feedbackTargets.length > 0 || g.hasHiddenFeedbackTargets)
  } else {
    // Use the stored summary of the group, the same one the organisation's summary uses for the course unit row
    const groupSummaries = groupIds.length > 0 ? await scopedSummary.findAll({ where: { entityId: groupIds } }) : []

    surveyGroups = [makeSurveyGroup(null, orderedFeedbackTargets, sumSummaries(groupSummaries))]
  }

  // The count of hidden feedbacks is shown only to the admins of the organisations and to the teachers of the
  // feedback target itself, the same as in the teacher's summary. The totals cover the whole group, so they keep
  // it only for the admins of any of the group's organisations, the same ones who see it on the course unit's row
  // in the organisation's summary. This is done only after the totals are computed, so that they are not affected.
  if (!user.isAdmin) {
    const adminOrgIds = new Set(orgAccess.filter(o => o.access?.admin).map(o => o.organisation.id))
    const isAdminOfAny = (orgIds: string[]) => orgIds.some(id => adminOrgIds.has(id))
    const isAdminOfGroup = isAdminOfAny(allOrgIds)

    for (const group of surveyGroups) {
      if (!isAdminOfGroup) deleteHiddenCount(group.summary?.data)

      for (const fbt of group.feedbackTargets) {
        const isTeacherOfFeedbackTarget = fbt.userFeedbackTargets?.some(
          ufbt => ufbt.userId === user.id && ufbt.hasTeacherAccess()
        )
        if (!isTeacherOfFeedbackTarget && !isAdminOfAny(getFeedbackTargetOrgIds(fbt))) {
          deleteHiddenCount(fbt.summary?.data)
        }
      }
    }
  }

  return {
    courseCode: shownCourseUnit.courseCode,
    // The client tells the user if this code is not among the codes of the survey groups
    requestedCourseCode: courseCode,
    name: shownCourseUnit.name,
    surveyGroups,
  }
}
