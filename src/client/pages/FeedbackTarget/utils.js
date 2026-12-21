import { getSafeCourseCode } from '../../util/courseIdentifiers'

export const copyLink = link => {
  navigator.clipboard.writeText(link)
}

export const getCourseUnitSummaryPath = feedbackTarget => {
  const safeCourseCode = getSafeCourseCode({ courseCode: feedbackTarget?.courseUnit?.courseCode })

  // Show all realisations, so that the realisation this link was opened from is included even if it is
  // not from the current year
  const summaryPath = `/course-summary/course-unit/${safeCourseCode}?option=all`

  return summaryPath
}
