import { LanguageId, LocalizedString } from '@common/types/common'
import { TFunction } from 'i18next'
import _ from 'lodash'
import { InferAttributes, ModelStatic, Op } from 'sequelize'
import XLSX from 'xlsx'

import type { SummaryAttributes } from '../../models/summary'

import { getMeanOption } from '../../../common/questionResults'
import {
  Organisation,
  CourseUnit,
  FeedbackTarget,
  CourseRealisationsOrganisation,
  CourseRealisation,
  CourseUnitsOrganisation,
  User,
  Question,
  Summary,
} from '../../models'
import { ApplicationError } from '../../util/ApplicationError'
import { SUMMARY_EXCLUDED_ORG_IDS } from '../../util/config'
import { i18n } from '../../util/i18n'
import { getLanguageValue } from '../../util/languageUtils'
import { getUserOrganisationAccess } from '../organisationAccess/organisationAccess'
import { getSummaryQuestions } from '../questions'
import {
  getSummaryAccessibleOrganisationIds,
  getDirectlyAccessibleOrganisationIds,
  getAccessibleCourseRealisationIds,
} from './access'
import { getTeacherSummary } from './getTeacherSummary'
import {
  getScopedSummary,
  sumSummaries,
  getOrganisationCodeById,
  getOrganisationCourseRealisationIds,
  orderByTeachingInPeriod,
  isTaughtInPeriod,
} from './utils'

const getOrganisations = async (scopedSummary: ModelStatic<Summary>, organisationIds: string[]) => {
  const organisations = await Organisation.findAll({
    attributes: ['id', 'name', 'code'],
    where: {
      id: {
        [Op.in]: organisationIds,
        [Op.notIn]: SUMMARY_EXCLUDED_ORG_IDS,
      },
    },
    include: [
      {
        model: scopedSummary,
        as: 'summaries',
        required: true,
      },
      {
        model: CourseUnitsOrganisation,
        as: 'courseUnitsOrganisations',
        attributes: ['courseUnitId'],
        separate: true,
      },
      {
        model: CourseRealisationsOrganisation,
        as: 'courseRealisationsOrganisations',
        attributes: ['courseRealisationId'],
        separate: true,
      },
    ],
    order: [['code', 'ASC']],
  })

  return organisations
}

const getCourseUnits = async (scopedSummary: ModelStatic<Summary>, courseUnitIds: string[]) => {
  const courseUnits = await CourseUnit.findAll({
    where: {
      id: courseUnitIds,
      // Like in the organisation's summary, course units whose validity has not started are left out
      validityPeriod: {
        startDate: {
          [Op.lt]: new Date(),
        },
      },
    },
    attributes: ['courseCode', 'name', 'id', 'groupId', 'validityPeriod'],
    include: [
      {
        model: scopedSummary,
        as: 'groupSummaries',
        required: true,
      },
      {
        model: FeedbackTarget, // To join CURs later
        as: 'feedbackTargets',
        attributes: ['courseRealisationId', 'id'],
        // Not required, like in the organisation's summary: when none of the course units of a group in
        // the organisation was taught in the period, one without feedback targets may be shown for the group
        required: false,
      },
      // A course unit has a summary of its own in the period only if it was taught in the period
      {
        model: scopedSummary,
        as: 'summaries',
        attributes: ['id'],
        where: { entityType: 'courseUnit' },
        required: false,
      },
    ],
  })

  return courseUnits
}

const getCourseRealisations = async (scopedSummary: ModelStatic<Summary>, courseRealisationIds: string[]) => {
  const courseRealisations = await CourseRealisation.findAll({
    attributes: ['id', 'name', 'startDate', 'endDate'],
    where: {
      id: _.uniq(courseRealisationIds),
    },
    include: [
      {
        model: scopedSummary,
        as: 'summary',
        required: true,
      },
      {
        model: CourseRealisationsOrganisation,
        as: 'courseRealisationsOrganisations',
        attributes: ['organisationId'],
        required: true,
      },
      {
        model: FeedbackTarget,
        as: 'feedbackTargets',
        attributes: ['id'],
        required: true,
        include: [
          {
            model: CourseUnit,
            as: 'courseUnit',
            attributes: ['courseCode'],
            required: true,
          },
        ],
      },
    ],
  })

  return courseRealisations
}

/**
 * Get the course code of each course realisation: the code of its own course unit, i.e. the code it was taught
 * under, not the code shown for the course unit group.
 */
const getCourseCodeByCourseRealisationId = async (courseRealisationIds: string[]) => {
  const feedbackTargets = await FeedbackTarget.findAll({
    attributes: ['courseRealisationId'],
    // The same feedback targets the summaries are built from: one for each course realisation
    where: { courseRealisationId: courseRealisationIds, userCreated: false },
    include: [
      {
        model: CourseUnit,
        as: 'courseUnit',
        attributes: ['courseCode'],
        required: true,
      },
    ],
  })

  return new Map(feedbackTargets.map(fbt => [fbt.courseRealisationId, fbt.courseUnit?.courseCode]))
}

const getAccessibleCourseRealisations = async (
  user: User,
  courseRealisations: InferAttributes<CourseRealisation>[]
) => {
  const orgAccess = await getUserOrganisationAccess(user)
  const accessibleCurIds = await getAccessibleCourseRealisationIds(user)

  const accessibleCourseRealisations = courseRealisations.filter(cur => {
    const curOrgIds = cur.courseRealisationsOrganisations?.map(curo => curo.organisationId) ?? []
    const hasOrgAccess = Object.values(orgAccess).some(o => curOrgIds.includes(o.organisation.id))
    if (user.isAdmin || hasOrgAccess) return true

    return accessibleCurIds.includes(cur.id)
  })

  return accessibleCourseRealisations
}

const getDefaultHeaders = (questions: InferAttributes<Question>[], t: TFunction, language: LanguageId) => {
  const defaultHeaders = questions
    .map(q => ('label' in q.data ? getLanguageValue(q.data?.label, language) : ''))
    .concat([t('common:studentCount'), t('courseSummary:feedbackCount'), t('courseSummary:feedbackResponsePercentage')])

  return defaultHeaders
}

// In xlsx terms aoa = array of arrays
const commonPartOfAoa = (
  language: LanguageId,
  questions: InferAttributes<Question>[],
  target: { summary?: SummaryAttributes; name: LocalizedString | null }
) => {
  const targetName = target.name ? (getLanguageValue(target.name, language) ?? '') : ''
  const summaryData = target.summary?.data

  // Missing values are left undefined, so that their cells are empty, like the dash in the UI,
  // and can't be mistaken for zeros
  const questionResults = questions.map(q => {
    const mean = summaryData?.result[q.id]?.mean

    // Means are at least 1 when there are answers, so like the UI, treat 0 as no answers
    if (!mean) return undefined

    // The mean of the workload question is not meaningful as such, so show the label of the option
    // it rounds to, like the UI does
    if (q.secondaryType === 'WORKLOAD') {
      return getLanguageValue(getMeanOption(mean, q)?.label, language) ?? undefined
    }

    return mean
  })

  return [
    targetName,
    ...questionResults,
    summaryData?.studentCount,
    summaryData?.feedbackCount,
    // With summary data, 0 % is a real value: no feedback response has been given
    summaryData ? summaryData.feedbackResponsePercentage * 100 : undefined,
  ]
}

const getUniqueHeaders = (t: TFunction, sheetName: string) => {
  if (sheetName === 'organisations') return [t('common:organisationCode'), t('common:name')]

  if (sheetName === 'course-units') return ['group_id', t('common:courseCode'), t('common:name')]

  return ['id', t('common:courseCode'), t('common:name'), t('common:startDate'), t('common:endDate')]
}

const getJSON = <T extends Organisation | CourseUnit>(targets: T[], targetType: string): InferAttributes<T>[] => {
  const targetJSON = targets.map(target => {
    const summaries = (targetType === 'org' ? target.summaries : target.groupSummaries) ?? []
    target.summary = sumSummaries(summaries)
    if (targetType === 'org') {
      delete target.dataValues.summaries
    } else {
      delete target.dataValues.groupSummaries
    }

    return target.toJSON() as InferAttributes<T>
  })

  return targetJSON
}

type ExportXLSXParams = {
  user: User
  startDate: string
  endDate: string
  includeOrgs: boolean
  includeCUs: boolean
  includeCURs: boolean
  organisationId?: string
}

export const exportXLSX = async ({
  user,
  startDate,
  endDate,
  includeOrgs,
  includeCUs,
  includeCURs,
  organisationId,
}: ExportXLSXParams) => {
  const [accessibleOrganisationIds, directlyAccessibleOrganisationIds] = await Promise.all([
    getSummaryAccessibleOrganisationIds(user),
    getDirectlyAccessibleOrganisationIds(user),
  ])

  if (organisationId && !accessibleOrganisationIds.includes(organisationId)) {
    throw ApplicationError.Forbidden('User does not have access to the organisation')
  }

  const userLanguage = user.language ?? 'en'

  const t = i18n.getFixedT(userLanguage)

  const organisationCode = organisationId ? await getOrganisationCodeById(organisationId) : undefined

  // TODO: make sure this works as intended
  const questions = await getSummaryQuestions(organisationCode, new Date(startDate))
  const defaultHeaders = getDefaultHeaders(questions, t, userLanguage)

  const workbook = XLSX.utils.book_new()
  const addSheetToWorkbook = (dataAoa: any[][], sheetName: string) => {
    const headers = [[...getUniqueHeaders(t, sheetName), ...defaultHeaders]]
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(headers.concat(dataAoa)), sheetName)
  }

  const scopedSummary = getScopedSummary({ startDate, endDate })

  const teacherOrganisations = await getTeacherSummary({
    user,
    startDate,
    endDate,
    extraOrgId: undefined,
    extraOrgMode: undefined,
  })

  const organisationIds = organisationId ? [organisationId] : accessibleOrganisationIds
  const organisations = await getOrganisations(scopedSummary, organisationIds)

  // An organisation may be in organisationIds only because it is the parent of an organisation the
  // user has access to. Its own course units should not end up in the export.
  const directlyAccessibleIds = new Set(directlyAccessibleOrganisationIds)
  const courseUnitIds = organisations
    .filter(org => directlyAccessibleIds.has(org.id))
    .flatMap(org => org.courseUnitsOrganisations?.map(cuo => cuo.courseUnitId) ?? [])
    .filter((courseUnitId): courseUnitId is string => Boolean(courseUnitId))
  const courseUnits = await getCourseUnits(scopedSummary, courseUnitIds)

  const getAllTargets = <T extends Organisation | CourseUnit | CourseRealisation>(
    organisationTargets: InferAttributes<T>[],
    targetType: string
  ) => {
    // TODO: see if we can do something about the casting as any here
    let teacherOrganisationsTargets: InferAttributes<T>[] = teacherOrganisations as any

    if (targetType === 'cu') {
      teacherOrganisationsTargets = teacherOrganisations.flatMap(org => org.courseUnits) as any
    } else if (targetType === 'cur') {
      teacherOrganisationsTargets = teacherOrganisations.flatMap(org =>
        org.courseUnits?.flatMap(cu => cu.courseRealisations)
      ) as any
    }

    // A course unit group is one row. The teacher's own list may show a different course unit of the
    // same group than the organisation's, so course units are made unique by group.
    const allTargets = _.uniqBy(
      organisationId ? organisationTargets : organisationTargets.concat(teacherOrganisationsTargets),
      targetType === 'cu' ? 'groupId' : 'id'
    )

    return allTargets
  }

  if (includeOrgs) {
    const allOrganisations = getAllTargets(getJSON(organisations, 'org'), 'org')

    const organisationsAoa = allOrganisations.map(org => [org.code, ...commonPartOfAoa(userLanguage, questions, org)])

    addSheetToWorkbook(organisationsAoa, 'organisations')
  }

  if (includeCUs) {
    // Like in the UI, each group is shown by its course unit that was taught in the period, so that the course
    // code and name are the ones used then, even when the code has changed
    const courseUnitPerGroup = Object.values(_.groupBy(courseUnits, cu => cu.groupId)).map(groupCourseUnits => {
      const [courseUnit] = orderByTeachingInPeriod(groupCourseUnits, isTaughtInPeriod, { startDate, endDate })
      delete courseUnit.dataValues.summaries

      return courseUnit
    })
    const allCourseUnits = getAllTargets(getJSON(courseUnitPerGroup, 'cu'), 'cu')

    const courseUnitsAoa = allCourseUnits.map(cu => [
      cu.groupId,
      cu.courseCode,
      ...commonPartOfAoa(userLanguage, questions, cu),
    ])

    addSheetToWorkbook(courseUnitsAoa, 'course-units')
  }

  if (includeCURs) {
    const organisationCourseRealisationIds = getOrganisationCourseRealisationIds(organisations, courseUnits).filter(
      (id): id is string => Boolean(id)
    )

    const courseRealisations = await getCourseRealisations(scopedSummary, organisationCourseRealisationIds)

    const allCourseRealisations = getAllTargets(courseRealisations, 'cur')

    const accessibleCourseRealisations = await getAccessibleCourseRealisations(
      user,
      allCourseRealisations as InferAttributes<CourseRealisation>[]
    )

    const courseCodeByCourseRealisationId = await getCourseCodeByCourseRealisationId(
      accessibleCourseRealisations.map(cur => cur.id)
    )

    const courseRealisationsAoa = accessibleCourseRealisations.map(cur => {
      const courseCode = courseCodeByCourseRealisationId.get(cur.id)
      const [curName, ...rest] = commonPartOfAoa(userLanguage, questions, cur)

      return [cur.id, courseCode, curName, cur.startDate, cur.endDate, ...rest]
    })

    addSheetToWorkbook(courseRealisationsAoa, 'course-realisations')
  }

  const xlsxFile = XLSX.write(workbook, { type: 'buffer', bookSST: false })
  const fileName = `norppa_${startDate}-${endDate}.xlsx`

  return {
    xlsxFile,
    fileName,
  }
}
