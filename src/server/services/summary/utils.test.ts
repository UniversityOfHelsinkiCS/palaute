import { describe, expect, it, vi } from 'vitest'

import type { SummaryData } from '../../models/summary'

vi.mock('../../models', () => ({}))

const { sumSummaryDatas } = await import('./utils')

const summaryData = (data: Partial<SummaryData>): SummaryData => ({
  result: {},
  studentCount: 0,
  hiddenCount: 0,
  feedbackCount: 0,
  feedbackResponsePercentage: 0,
  ...data,
})

describe('sumSummaryDatas', () => {
  it('weights the feedback response percentage by the number of feedback targets', () => {
    // e.g. the open university part and the rest of an organisation
    const openUniversity = summaryData({ feedbackResponsePercentage: 1, feedbackTargetCount: 10 })
    const rest = summaryData({ feedbackResponsePercentage: 0.5, feedbackTargetCount: 1000 })

    const sum = sumSummaryDatas([openUniversity, rest])

    expect(sum.feedbackResponsePercentage).toBeCloseTo(510 / 1010)
    expect(sum.feedbackTargetCount).toBe(1010)
  })

  it('counts a summary without a feedback target count as one feedback target', () => {
    const feedbackTargets = [1, 0, 0, 1].map(feedbackResponsePercentage => summaryData({ feedbackResponsePercentage }))

    const sum = sumSummaryDatas(feedbackTargets)

    expect(sum.feedbackResponsePercentage).toBe(0.5)
    expect(sum.feedbackTargetCount).toBe(4)
  })

  it('gives the same percentage whether built from feedback targets directly or in two steps', () => {
    const feedbackTargets = [1, 1, 1, 0, 0].map(feedbackResponsePercentage =>
      summaryData({ feedbackResponsePercentage })
    )

    const direct = sumSummaryDatas(feedbackTargets)
    const inTwoSteps = sumSummaryDatas([
      sumSummaryDatas(feedbackTargets.slice(0, 1)),
      sumSummaryDatas(feedbackTargets.slice(1)),
    ])

    expect(inTwoSteps.feedbackResponsePercentage).toBeCloseTo(direct.feedbackResponsePercentage)
  })

  it('gives zero instead of NaN when there is nothing to sum', () => {
    expect(sumSummaryDatas([]).feedbackResponsePercentage).toBe(0)
  })
})
