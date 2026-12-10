import type { Locator, Page } from '@playwright/test'

import fs from 'node:fs/promises'
import path from 'node:path'

import { expect, test } from '../support/test'
import { type Band, type Cue, openBand } from './band'
import { createDemo, type Demo } from './demo'
import { getNarrator } from './narration'
import { encodeVideo, type PlacedClip, updateIndex } from './output'
import { CURTAIN_FADE_MS, installOverlay, showCurtain } from './overlay'
import { createTranslate, type Translate } from './translate'

export type Language = 'fi' | 'sv' | 'en'
export type Caption = { fi: string; sv?: string; en?: string }

export type ManualOptions = { lang: Language }

type Recording = {
  startedAt: number
  speakingUntil: number
  // Ms from the start, null before the first caption
  firstCaptionMs: number | null
  clips: PlacedClip[]
  captions: string[]
  // Drawn on the band below the video, times in ms from the start
  cues: Cue[]
  // Curtains end the caption before them
  curtainsMs: number[]
}

type ManualFixtures = {
  demo: Demo
  /** A UI label in the video's language, like t('common:save') */
  t: Translate
  /** Text the user types, in the video's language */
  localize: (text: Caption) => string
  band: Band
  recording: Recording
  /** Shows the text and plays its narration. Each language must fit on two lines, about 150 characters, or the scenario fails: split a longer one into two captions. */
  caption: (text: Caption, minMs?: number) => Promise<void>
  /** Points the cursor at an element without clicking, to show what a caption is about */
  hover: (locator: Locator) => Promise<void>
  click: (locator: Locator) => Promise<void>
  fill: (locator: Locator, text: string) => Promise<void>
  scrollTo: (locator: Locator) => Promise<void>
  pause: (ms?: number) => Promise<void>
  /** Covers changes the viewer should not see, like seeding data, with a card telling what happens meanwhile. */
  curtain: (text: Caption, change: () => Promise<void>) => Promise<void>
}

const narrationPass = process.env.MANUAL_PASS === 'narrate'
// CI's tests: the steps without narration or a video
const checkPass = process.env.MANUAL_PASS === 'check'
// Both run the same steps as the recording without the pacing
const unpaced = narrationPass || checkPass
const pace = (ms: number) => (unpaced ? 0 : ms)
const scrollBehavior: ScrollBehavior = unpaced ? 'instant' : 'smooth'

const STEP_DELAY = 600
const TYPE_DELAY = 60
const CURSOR_MOVE_MS = 500
const CURSOR_STEPS = 18
const MIN_CAPTION_MS = 1600
const CAPTION_MS_PER_CHAR = 60
const NARRATION_GAP_MS = 600
// How far into a caption the action starts, so the viewer hears what is about to happen first
const CAPTION_LEAD_MS = 1000
// Kept before the first caption when the page load at the start is cut off
const INTRO_MS = 500
const OUTRO_MS = 1200
const SETTLE_MS = 1500
const SCROLL_MS = 900
// Share of the screen height at the top and bottom where an action is scrolled to the middle first
const SCREEN_EDGE = 0.25

// CI lists the scenarios to generate narration for, and fails a recording without it
const missingNarration = async (file: string, text: string) => {
  const listFile = process.env.MANUAL_MISSING_FILE
  if (listFile) return fs.appendFile(listFile, `${path.basename(file)}\n`)
  if (process.env.CI) throw new Error(`No narration for: ${text}`)
  console.warn(`No narration for: ${text}`)
}

// The browser would only scroll an element just inside the edge of the screen, away from the viewer's focus
const centerOnScreen = async (page: Page, locator: Locator) => {
  await locator.waitFor()
  const box = await locator.boundingBox()
  const height = page.viewportSize()?.height
  if (!box || !height) return
  const center = box.y + box.height / 2
  if (center > height * SCREEN_EDGE && center < height * (1 - SCREEN_EDGE)) return

  await locator.evaluate((element, behavior) => element.scrollIntoView({ behavior, block: 'center' }), scrollBehavior)
  // Elements that cannot scroll, like the navbar, stay put and need no wait
  let previous = box
  for (let waited = 0; waited < SCROLL_MS * 2; waited += 100) {
    await page.waitForTimeout(pace(100))
    const current = await locator.boundingBox()
    if (!current || current.y === previous.y) break
    previous = current
  }
}

const CURTAIN_MIN_MS = 2000
// Lets the viewer see what changed before the video continues
const AFTER_CURTAIN_MS = 500

// index.html loads Open Sans from Google Fonts, without it the videos would show a fallback font
const FONT_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']

const readingTime = (text: string) => Math.max(MIN_CAPTION_MS, text.length * CAPTION_MS_PER_CHAR)

export const manualTest = test.extend<ManualOptions & ManualFixtures>({
  lang: ['fi', { option: true }],

  // Each scenario seeds the demo data itself
  // eslint-disable-next-line no-empty-pattern -- Playwright requires the destructuring
  resetDb: async ({}, use) => {
    await use()
  },

  // The UI language comes from the seeded users
  demo: async ({ request, page, lang }, use) => {
    await use(createDemo(request, page, lang))
  },

  t: async ({ lang }, use) => {
    await use(createTranslate(lang))
  },

  localize: async ({ lang }, use) => {
    await use(text => text[lang] ?? text.fi)
  },

  // Fails the video if the browser talks to anything but the local app, like Sentry or another real service
  page: async ({ page, baseURL }, use) => {
    const appOrigin = new URL(baseURL!).origin
    const blocked: string[] = []
    await page.route('**/*', route => {
      const request = route.request()
      const { origin } = new URL(request.url())
      if (origin === appOrigin || (request.method() === 'GET' && FONT_ORIGINS.includes(origin))) return route.continue()
      blocked.push(`${request.method()} ${request.url()}`)
      return route.abort('blockedbyclient')
    })
    await use(page)
    expect(blocked).toEqual([])
  },

  band: async ({ browser, page }, use) => {
    const band = await openBand(browser, page.viewportSize()!.width)
    await use(band)
    await band.close()
  },

  recording: [
    async ({ page, band, lang }, use, testInfo) => {
      await installOverlay(page)
      const recording: Recording = {
        startedAt: Date.now(),
        speakingUntil: 0,
        firstCaptionMs: null,
        clips: [],
        captions: [],
        cues: [],
        curtainsMs: [],
      }

      await use(recording)

      if (!unpaced) await page.waitForTimeout(Math.max(0, recording.speakingUntil - Date.now()) + OUTRO_MS)
      const video = page.video()
      // Cut the blank page and loading before the first caption
      const trimMs = Math.max(0, (recording.firstCaptionMs ?? 0) - INTRO_MS)
      const durationMs = Date.now() - recording.startedAt - trimMs
      await page.close()
      if (unpaced || !video || testInfo.status !== testInfo.expectedStatus) return

      const clips = recording.clips.map(clip => ({
        ...clip,
        offsetMs: clip.offsetMs - trimMs,
      }))

      // Served by the app, also by the dev server
      const dir = path.resolve(__dirname, '../../public/manual', lang)
      const slug = path.basename(testInfo.file, '.manual.ts')
      await fs.mkdir(dir, { recursive: true })
      const webmPath = path.join(dir, `${slug}.webm`)
      await video.saveAs(webmPath)
      const bandList = await band.draw({
        dir: testInfo.outputPath('band'),
        cues: recording.cues.map(cue => ({ ...cue, startMs: cue.startMs - trimMs })),
        stopsMs: recording.curtainsMs.map(ms => ms - trimMs),
        durationMs,
      })
      const videoPath = await encodeVideo(webmPath, { clips, bandList, trimMs, durationMs })
      await updateIndex(dir, {
        slug,
        // The title is in Finnish, the other languages are annotations like { type: 'en', description: 'Title' }
        title: testInfo.annotations.find(annotation => annotation.type === lang)?.description ?? testInfo.title,
        url: `/manual/${lang}/${path.basename(videoPath)}`,
        durationMs,
        captions: recording.captions,
      })
      console.log(`Saved ${path.relative(process.cwd(), videoPath)}`)
    },
    { auto: true },
  ],

  caption: async ({ page, lang, band, recording }, use, testInfo) => {
    await use(async (caption, minMs = 0) => {
      const text = caption[lang] ?? caption.fi
      await band.assertFits(text)
      if (checkPass) return
      if (!caption[lang]) console.warn(`No ${lang} caption, using fi: ${caption.fi}`)

      const narrator = await getNarrator()
      const clip = await narrator.narrate(text, lang)
      if (!clip && !narrator.online) await missingNarration(testInfo.file, text)
      if (narrationPass) return
      if (clip && !clip.cached) console.warn(`Narration was not pre-generated, the video freezes here: ${text}`)

      // The video starts just before the first caption, so the page must have rendered. This wait is cut out.
      if (recording.firstCaptionMs === null) {
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(SETTLE_MS)
      }
      // Actions run while a caption is spoken, but the next caption waits for the previous one to finish
      await page.waitForTimeout(Math.max(0, recording.speakingUntil + NARRATION_GAP_MS - Date.now()))
      const startMs = Date.now() - recording.startedAt
      recording.firstCaptionMs ??= startMs
      recording.captions.push(text)
      if (clip) recording.clips.push({ path: clip.path, offsetMs: startMs })
      recording.cues.push({ text, startMs })
      recording.speakingUntil = Date.now() + (clip ? clip.durationMs : readingTime(text))
      await page.waitForTimeout(Math.max(minMs, CAPTION_LEAD_MS))
    })
  },

  hover: async ({ page }, use) => {
    let cursor = { x: 0, y: 0 }

    await use(async locator => {
      await centerOnScreen(page, locator)
      const box = await locator.boundingBox()
      if (!box) throw new Error('Element has no bounding box, is it visible?')
      const target = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      for (let step = 1; step <= CURSOR_STEPS; step++) {
        const progress = step / CURSOR_STEPS
        await page.mouse.move(cursor.x + (target.x - cursor.x) * progress, cursor.y + (target.y - cursor.y) * progress)
        await page.waitForTimeout(pace(CURSOR_MOVE_MS / CURSOR_STEPS))
      }
      cursor = target
      await page.waitForTimeout(pace(150))
    })
  },

  click: async ({ page, hover }, use) => {
    await use(async locator => {
      await hover(locator)
      await locator.click()
      await page.waitForTimeout(pace(STEP_DELAY))
    })
  },

  fill: async ({ page, click }, use) => {
    await use(async (locator, text) => {
      await click(locator)
      await locator.pressSequentially(text, { delay: pace(TYPE_DELAY) })
      await page.waitForTimeout(pace(STEP_DELAY))
    })
  },

  scrollTo: async ({ page }, use) => {
    await use(async locator => {
      await locator.evaluate(
        (element, behavior) => element.scrollIntoView({ behavior, block: 'center' }),
        scrollBehavior
      )
      await page.waitForTimeout(pace(SCROLL_MS))
    })
  },

  curtain: async ({ page, lang, recording }, use) => {
    await use(async (text, change) => {
      // A quiet pause between the scenes, so the caption before it is finished and removed first
      await page.waitForTimeout(pace(Math.max(0, recording.speakingUntil + NARRATION_GAP_MS - Date.now())))
      recording.curtainsMs.push(Date.now() - recording.startedAt)
      const shownAt = Date.now()
      recording.captions.push(text[lang] ?? text.fi)
      await showCurtain(page, text[lang] ?? text.fi)
      await page.waitForTimeout(pace(CURTAIN_FADE_MS))
      await change()
      await page.waitForTimeout(pace(Math.max(STEP_DELAY, shownAt + CURTAIN_MIN_MS - Date.now())))
      await showCurtain(page, null)
      await page.waitForTimeout(pace(CURTAIN_FADE_MS + AFTER_CURTAIN_MS))
    })
  },

  pause: async ({ page }, use) => {
    await use(async (ms = STEP_DELAY) => {
      if (!unpaced) await page.waitForTimeout(ms)
    })
  },
})

export { expect } from '../support/test'
