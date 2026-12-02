import { FeedbackTarget, Summary, UserFeedbackTarget } from '../../models'
import feedbackTargetCache from '../feedbackTargets/feedbackTargetCache'
import { getOrCreateSummary } from './getOrCreateSummary'

/**
 * Refreshes the student counts of a course realisation's feedback targets after its enrolments change.
 * The updater writes enrolments straight to the db, so neither the summaries nor the fbt cache notice by themselves.
 */
export const updateSummaryStudentCountsOfCourseRealisation = async (courseRealisationId: string) => {
  const feedbackTargets = await FeedbackTarget.findAll({
    where: { courseRealisationId },
    attributes: ['id'],
  })

  for (const { id: feedbackTargetId } of feedbackTargets) {
    const summary = await Summary.findOne({ where: { feedbackTargetId } })

    if (!summary) {
      await getOrCreateSummary(feedbackTargetId)
    } else if (summary.data) {
      const studentCount = await UserFeedbackTarget.count({
        where: { feedbackTargetId, accessStatus: 'STUDENT' },
      })
      await Summary.update({ data: { ...summary.data, studentCount } }, { where: { feedbackTargetId } })
    }

    await feedbackTargetCache.invalidate(feedbackTargetId)
  }
}
