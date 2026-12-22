import * as datefns from 'date-fns'
import _ from 'lodash'
import { InferAttributes } from 'sequelize'

import { Summary, Organisation, CourseUnit, CourseRealisation } from '../../models'
import { FeedbackData } from '../../models/feedback'
import { SummaryAttributes, SummaryData, SummaryResult } from '../../models/summary'
import { WORKLOAD_QUESTION_ID_ORDER, WORKLOAD_QUESTION_ID } from '../../util/config'

const mapOptionIdToValue = (optionId: string, questionId: string | number) => {
  if (Number(questionId) === WORKLOAD_QUESTION_ID) {
    return WORKLOAD_QUESTION_ID_ORDER.indexOf(optionId) + 1
  }
  return Number(optionId)
}

const sumQuestionResults = (results: SummaryResult[], questionId: string) => {
  const distribution: Record<string, number> = {}

  for (const result of results) {
    Object.entries(result.distribution).forEach(([optionId, count]: [string, number]) => {
      distribution[optionId] = (distribution[optionId] ?? 0) + count
    })
  }

  let totalValue = 0
  let totalAnsweredCount = 0
  Object.entries(distribution).forEach(([optionId, count]) => {
    if (Number(optionId) !== 0) {
      totalValue += count * mapOptionIdToValue(optionId, questionId)
      totalAnsweredCount += count
    }
  })

  return {
    mean: totalAnsweredCount > 0 ? totalValue / totalAnsweredCount : 0,
    distribution,
  }
}

const sumSummaryDatas = (summaryDatas: SummaryData[]) => {
  const data: SummaryData = {
    result: {},
    studentCount: 0,
    hiddenCount: 0,
    feedbackCount: 0,
    feedbackResponsePercentage: 0,
    feedbackTargetCount: 0,
  }

  // The percentage of each summary is weighted by its number of feedback targets,
  // so that e.g. the open university and the rest of an organisation are combined correctly.
  let feedbackTargetCount = 0
  let feedbackResponseCount = 0

  for (const summaryData of summaryDatas) {
    data.studentCount += summaryData.studentCount
    data.hiddenCount += summaryData.hiddenCount
    data.feedbackCount += summaryData.feedbackCount

    const weight = summaryData.feedbackTargetCount ?? 1
    feedbackTargetCount += weight
    feedbackResponseCount += summaryData.feedbackResponsePercentage * weight

    for (const questionId of Object.keys(summaryData.result)) {
      if (!data.result[questionId]) {
        data.result[questionId] = {
          mean: 0,
          distribution: {},
        }
      }

      data.result[questionId] = sumQuestionResults(
        [data.result[questionId], summaryData.result[questionId]],
        questionId
      )
    }
  }

  data.feedbackTargetCount = feedbackTargetCount
  data.feedbackResponsePercentage = feedbackTargetCount > 0 ? feedbackResponseCount / feedbackTargetCount : 0

  return data
}

const sumSummaries = (summaries?: SummaryAttributes[]) => {
  if (!summaries?.length) {
    return undefined
  }

  // De-duplicate input by entityId + startDate + endDate + extraOrgIds
  const deduplicatedSummaries = _.uniqBy(
    summaries,
    s => `${s.entityId}:${s.startDate}:${s.endDate}:${s.extraOrgIds ? s.extraOrgIds.join('+') : ''}`
  )

  // Filter out invalid dates and summaries with overlapping time spans
  const filteredSummaries = deduplicatedSummaries.filter(s => {
    const startDate = datefns.parseISO(s.startDate)
    const endDate = datefns.parseISO(s.endDate)
    const isValidDateRange = datefns.isValid(startDate) && datefns.isValid(endDate)

    if (!isValidDateRange) {
      return false
    }

    return (
      isValidDateRange &&
      !deduplicatedSummaries.some(s2 => {
        const startDate2 = datefns.parseISO(s2.startDate)
        const endDate2 = datefns.parseISO(s2.endDate)

        const key1 = `${s.entityId}:${s.extraOrgIds ? s.extraOrgIds.join('+') : ''}`
        const key2 = `${s2.entityId}:${s2.extraOrgIds ? s2.extraOrgIds.join('+') : ''}`

        const timespan1 = `${startDate.toISOString()}:${endDate.toISOString()}`
        const timespan2 = `${startDate2.toISOString()}:${endDate2.toISOString()}`

        if (!datefns.isValid(s2.startDate) || !datefns.isValid(s2.endDate)) {
          return false
        }

        return (
          datefns.isWithinInterval(startDate, {
            start: startDate2,
            end: endDate2,
          }) &&
          datefns.isWithinInterval(endDate, {
            start: startDate2,
            end: endDate2,
          }) &&
          key1 === key2 &&
          timespan1 !== timespan2
        )
      })
    )
  })

  // If filteredSummaries is empty or has invalid dates, handle gracefully
  if (!filteredSummaries.length) return undefined

  // Sum up summary data
  const data = sumSummaryDatas(filteredSummaries.map(s => s.data))

  // Handle valid dates and avoid invalid time errors
  const validStartDates = filteredSummaries.map(s => datefns.parseISO(s.startDate)).filter(datefns.isValid)
  const validEndDates = filteredSummaries.map(s => datefns.parseISO(s.endDate)).filter(datefns.isValid)

  const startDate = datefns.min(validStartDates)
  const endDate = datefns.max(validEndDates)

  const summary: SummaryAttributes = {
    ...filteredSummaries[0],
    data,
    startDate: datefns.formatISO(startDate),
    endDate: datefns.formatISO(endDate),
  }

  return summary
}

const getScopedSummary = ({
  startDate,
  endDate,
  extraOrgId,
  extraOrgMode,
  allTime,
}: {
  startDate: string
  endDate: string
  extraOrgId?: string
  extraOrgMode?: string
  allTime?: boolean
}) => {
  const scopes: any = allTime ? [] : [{ method: ['at', startDate, endDate] }]
  if (extraOrgId) {
    if (extraOrgMode === 'exclude') {
      scopes.push({ method: ['noExtraOrg', extraOrgId] })
    }
    if (extraOrgMode === 'only') {
      scopes.push({ method: ['extraOrg', extraOrgId] })
    }
  }
  return Summary.scope(scopes)
}

/**
 * Adds new feedback data to the summary data.
 * Modifies the summary data in place and returns it.
 */
export const addFeedbackDataToSummary = (summaryData: SummaryData, feedbackData: FeedbackData) => {
  // Update summary question results based on the feedback data
  for (const { questionId, data: optionId } of feedbackData) {
    if (typeof optionId !== 'string') continue

    const optionValue = mapOptionIdToValue(optionId, questionId)

    // Make sure the value is not NaN
    if (!Number.isNaN(optionValue)) {
      let summaryResultForQuestion = summaryData.result[questionId]

      // Initialize the summary result for the question if it doesn't exist
      if (!summaryResultForQuestion) {
        summaryResultForQuestion = {
          mean: 0,
          distribution: {},
        }
        summaryData.result[questionId] = summaryResultForQuestion
      }

      // Increment the count for the option
      summaryResultForQuestion.distribution[optionId] = (summaryResultForQuestion.distribution[optionId] ?? 0) + 1

      // Calculate the new mean
      const oldSum = summaryResultForQuestion.mean * summaryData.feedbackCount
      const newSum = oldSum + optionValue
      summaryResultForQuestion.mean = newSum / (summaryData.feedbackCount + 1)
    }
  }

  // Increment the feedback count
  summaryData.feedbackCount += 1

  return summaryData
}

/**
 * Removes feedback data from the summary data.
 * Modifies the summary data in place and returns it.
 */
export const removeFeedbackDataFromSummary = (summaryData: SummaryData, feedbackData: FeedbackData) => {
  // Update summary question results based on the feedback data
  for (const { questionId, data: optionId } of feedbackData) {
    if (typeof optionId !== 'string') continue

    const summaryResultForQuestion = summaryData.result[questionId]

    const optionValue = mapOptionIdToValue(optionId, questionId)

    // Make sure the value is not NaN and the option exists in the summary
    if (summaryResultForQuestion && !Number.isNaN(optionValue)) {
      // Decrement the count for the option
      summaryResultForQuestion.distribution[optionId] = (summaryResultForQuestion.distribution[optionId] ?? 0) - 1
      // Remove the option if the count is zero (or below, which should not happen)
      if (summaryResultForQuestion.distribution[optionId] <= 0) {
        delete summaryResultForQuestion.distribution[optionId]
      }

      // Calculate the new mean
      const oldSum = summaryResultForQuestion.mean * summaryData.feedbackCount
      const newSum = oldSum - optionValue
      summaryResultForQuestion.mean = newSum / (summaryData.feedbackCount - 1)
    }
  }

  // Decrement the feedback count
  summaryData.feedbackCount -= 1

  return summaryData
}

type SummaryDataWithOptionalHiddenCount = Omit<SummaryData, 'hiddenCount'> & { hiddenCount?: number }

/**
 * Remove the count of hidden feedbacks from the summary data, when the user may not see it.
 * The caller decides who may see it.
 */
const deleteHiddenCount = (summaryData?: SummaryData | null) => {
  if (!summaryData) return

  delete (summaryData as SummaryDataWithOptionalHiddenCount).hiddenCount
}

type CourseUnitForSelection = Pick<CourseUnit, 'id' | 'courseCode' | 'validityPeriod'>

type Period = { startDate: string; endDate: string }

/**
 * Order the course units of a group so that the one representing the group in the given period comes
 * first: ones valid during the period, then ones that expired before it, then ones that became valid
 * only after it. Within each of these the one closest to the end of the period is first, so if the
 * course code changed during the period, the newer one is used. Without a period, the current date is
 * used. Course code and id are tie-breakers, so that the result never depends on the input order.
 */
const orderByValidityInPeriod = <T extends CourseUnitForSelection>(
  courseUnits: T[],
  period?: Period,
  now = new Date()
): T[] => {
  // The dates come from a JSON column, so they are strings at runtime. Missing ones become NaN.
  const getTime = (date?: Date | string | null) => (date ? new Date(date).getTime() : NaN)

  const periodStart = period ? getTime(period.startDate) : now.getTime()
  // The period may still be ongoing. Don't use a course unit whose validity has not started yet.
  const periodEnd = period ? Math.min(getTime(period.endDate), now.getTime()) : now.getTime()

  const getValidityRank = ({ validityPeriod }: T) => {
    if (getTime(validityPeriod?.startDate) > periodEnd) return 2
    if (getTime(validityPeriod?.endDate) <= periodStart) return 1
    return 0
  }

  const getDistanceFromPeriodEnd = ({ validityPeriod }: T) =>
    Math.abs(periodEnd - (getTime(validityPeriod?.startDate) || 0))

  return _.orderBy(courseUnits, [getValidityRank, getDistanceFromPeriodEnd, cu => cu.courseCode, cu => cu.id])
}

/**
 * Whether the course unit was taught in the period, for a course unit fetched with its own summaries
 * (entity type courseUnit) of the period as `summaries`. A course unit has a summary of its own in a period
 * only if it has feedback targets in it.
 */
const isTaughtInPeriod = (courseUnit: { summaries?: unknown[] | null }) => (courseUnit.summaries?.length ?? 0) > 0

/**
 * Order the course units of a group so that the one representing the group in the given period comes
 * first: the ones taught in the period, i.e. that have feedback targets in it, before the others, so that
 * the group is not shown with a course code nothing was taught under in the period. Among the taught ones,
 * and when none was taught, the order is that of orderByValidityInPeriod.
 */
const orderByTeachingInPeriod = <T extends CourseUnitForSelection>(
  courseUnits: T[],
  // NoInfer: T is taken from the list only. Otherwise TypeScript would also infer it from the predicate's
  // parameter, and with isTaughtInPeriod the returned course units would lose their own type.
  isTaughtInPeriod: (courseUnit: NoInfer<T>) => boolean,
  period?: Period,
  now = new Date()
): T[] =>
  // sortBy is stable, so the validity order is kept within both
  _.sortBy(orderByValidityInPeriod(courseUnits, period, now), cu => (isTaughtInPeriod(cu) ? 0 : 1))

const getOrganisationCodeById = async (organisationId: string) => {
  if (!organisationId) return undefined

  const organisationCode = await Organisation.findOne({
    attributes: ['code'],
    where: {
      id: organisationId,
    },
  })

  return organisationCode?.code
}

const mapCourseIdsToCourseCodes = (
  teacherOrganisations: InferAttributes<Organisation>[],
  courseRealisations: CourseRealisation[]
) => {
  const curIdToCourseCodeMapping: Record<string, string | null> = {}
  const teacherOrgCUs = teacherOrganisations.flatMap(org => org.courseUnits)

  teacherOrgCUs.forEach(cu => {
    cu?.courseRealisations?.forEach((cur: CourseRealisation) => {
      curIdToCourseCodeMapping[cur.id] = cu.courseCode
    })
  })

  courseRealisations.forEach(cur => {
    cur?.feedbackTargets?.forEach(fbt => {
      curIdToCourseCodeMapping[cur.id] = fbt.courseUnit?.courseCode ?? null
    })
  })

  return curIdToCourseCodeMapping
}

const getOrganisationCourseRealisationIds = (organisations: Organisation[], courseUnits: CourseUnit[]) =>
  organisations
    .flatMap(org => org.courseRealisationsOrganisations?.map(curo => curo.courseRealisationId))
    .concat(courseUnits.flatMap(cu => cu.feedbackTargets?.map(fbt => fbt.courseRealisationId)))

export {
  sumSummaryDatas,
  mapOptionIdToValue,
  sumSummaries,
  getScopedSummary,
  orderByValidityInPeriod,
  orderByTeachingInPeriod,
  isTaughtInPeriod,
  deleteHiddenCount,
  getOrganisationCodeById,
  mapCourseIdsToCourseCodes,
  getOrganisationCourseRealisationIds,
}
