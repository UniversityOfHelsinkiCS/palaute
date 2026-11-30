import { FeedbackTarget, Summary, UserFeedbackTarget } from '../../models'
import feedbackTargetCache from '../feedbackTargets/feedbackTargetCache'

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

    // A missing summary is created with a fresh count when it is first needed
    if (summary?.data) {
      const studentCount = await UserFeedbackTarget.count({
        where: { feedbackTargetId, accessStatus: 'STUDENT' },
      })
      // Sequelize doesn't notice changes inside a JSONB field, so update it with a new object
      await Summary.update({ data: { ...summary.data, studentCount } }, { where: { feedbackTargetId } })
    }

    // Group student counts are cached too, so drop the whole entry instead of patching it
    await feedbackTargetCache.invalidate(feedbackTargetId)
  }
}
