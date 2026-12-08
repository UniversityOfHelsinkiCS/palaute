import type { Page } from '@playwright/test'

import type { FeedbackTarget } from '../support/api'

import { teacher, student } from '../fixtures/headers'
import { contains, expect, test, textField } from '../support/test'

const openContinuousFeedbackTab = async (page: Page, fbt: FeedbackTarget) => {
  await page.goto('/courses')
  await page.locator('[data-testid=my-teaching-ended-tab]').click()
  await page.locator('[data-testid=my-teaching-course-unit-accordion-TEST_COURSE]').click()
  await page.locator(`[data-testid="my-teaching-feedback-target-item-link-${fbt.id}"]`).click()
  await page.locator('[data-testid="feedback-target-continuous-feedback-tab"]').click()
}

test.describe('Continuous feedback', () => {
  let fbt: FeedbackTarget

  test.beforeEach(async ({ api, loginAs }) => {
    ;[fbt] = await api.createFeedbackTarget({ extraStudents: 5 })
    await loginAs(teacher)
  })

  test('Teacher can enable continuous feedback, student can then give it, teacher can then respond to it and student can see the response', async ({
    page,
    loginAs,
  }) => {
    await openContinuousFeedbackTab(page, fbt)
    await page.locator('[data-testid=activateContinuousFeedback]').click()
    await expect(contains(page, 'Information has been saved')).toBeAttached()

    await loginAs(student)
    await page.locator('[data-testid=my-feedbacks-continuous-tab]').click()
    await page.locator('[data-testid=giveContinuousFeedback]').click()
    await page.locator('textarea').first().fill('Giving continuous feedback')
    await contains(page, 'Send feedback').click()
    await expect(contains(page, 'Feedback has been sent successfully')).toBeAttached()
    await expect(contains(page, 'Giving continuous feedback')).toBeAttached()

    await loginAs(teacher)
    await openContinuousFeedbackTab(page, fbt)
    await expect(contains(page, 'Giving continuous feedback')).toBeAttached()
    await page.locator('[data-testid=respondContinuousFeedback]').click()
    await textField(page, 'continuousFeedbackResponseInput').fill('Responding to continuous feedback')
    await page.locator('[data-testid=sendContinuousFeedbackResponse]').click()
    await expect(contains(page, 'Response sent successfully')).toBeAttached()
    await expect(contains(page, 'Responding to continuous feedback')).toBeAttached()

    await loginAs(student)
    await page.locator('[data-testid=my-feedbacks-continuous-tab]').click()
    await page.locator('[data-testid=giveContinuousFeedback]').click()
    await expect(contains(page, 'Responding to continuous feedback')).toBeAttached()
  })

  test('Student can edit their continuous feedback until a teacher has responded to it', async ({ page, loginAs }) => {
    await openContinuousFeedbackTab(page, fbt)
    await page.locator('[data-testid=activateContinuousFeedback]').click()
    await expect(contains(page, 'Information has been saved')).toBeAttached()

    await loginAs(student)
    await page.locator('[data-testid=my-feedbacks-continuous-tab]').click()
    await page.locator('[data-testid=giveContinuousFeedback]').click()
    await page.locator('textarea').first().fill('Original feedback')
    await contains(page, 'Send feedback').click()
    await expect(contains(page, 'Original feedback')).toBeAttached()
    await expect(page.locator('[data-testid=editContinuousFeedback]')).toBeFocused()

    await page.locator('[data-testid=editContinuousFeedback]').click()
    const editInput = textField(page, 'editContinuousFeedbackInput')
    await expect(editInput).toBeFocused()
    await editInput.fill('Edited feedback')
    await page.locator('[data-testid=saveContinuousFeedbackEdit]').click()
    await expect(contains(page, 'Feedback edited successfully')).toBeAttached()
    await expect(contains(page, 'Edited feedback')).toBeAttached()
    await expect(page.locator('[data-testid=editContinuousFeedback]')).toBeFocused()

    await loginAs(teacher)
    await openContinuousFeedbackTab(page, fbt)
    await expect(contains(page, 'Edited feedback')).toBeAttached()
    await page.locator('[data-testid=respondContinuousFeedback]').click()
    await textField(page, 'continuousFeedbackResponseInput').fill('Responding to edited feedback')
    await page.locator('[data-testid=sendContinuousFeedbackResponse]').click()
    await expect(contains(page, 'Response sent successfully')).toBeAttached()

    await loginAs(student)
    await page.locator('[data-testid=my-feedbacks-continuous-tab]').click()
    await page.locator('[data-testid=giveContinuousFeedback]').click()
    await expect(contains(page, 'Responding to edited feedback')).toBeAttached()
    await expect(page.locator('[data-testid=editContinuousFeedback]')).toHaveCount(0)
  })
})
