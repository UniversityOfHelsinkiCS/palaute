import type { Browser, Page } from '@playwright/test'

import fs from 'node:fs/promises'
import path from 'node:path'

export const BAND_HEIGHT = 124
const FONT = '600 32px "Open Sans"'
const LINE_HEIGHT = 42
const MAX_LINES = 2

export type Cue = { text: string; startMs: number }

const drawPage = async (browser: Browser, width: number) => {
  const page = await browser.newPage({ viewport: { width, height: BAND_HEIGHT } })
  await page.setContent(`<!doctype html>
<link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Open+Sans:600&display=block">
<style>
  html, body { margin: 0; height: 100%; background: #1c1c1e; }
  body { display: flex; align-items: center; justify-content: center; padding: 0 56px; }
  div { color: #fff; font: ${FONT}; line-height: ${LINE_HEIGHT}px; text-align: center; text-wrap: balance; }
</style>
<div></div>`)
  const loaded = await page.evaluate(async font => {
    await document.fonts.load(font)
    return document.fonts.check(font)
  }, FONT)
  if (!loaded) throw new Error('Open Sans did not load, the captions would be in another font')
  return page
}

const setText = (page: Page, text: string) =>
  page.evaluate(text => {
    const element = document.querySelector('div')!
    element.textContent = text
    return element.getBoundingClientRect().height
  }, text)

// A caption stays until the first stop after it: the next caption, a curtain or the end
const drawBand = async (
  page: Page,
  { dir, cues, stopsMs, durationMs }: { dir: string; cues: Cue[]; stopsMs: number[]; durationMs: number }
) => {
  const stops = [...cues.map(cue => cue.startMs), ...stopsMs, durationMs]
  const stretches: { text: string; ms: number }[] = []
  let at = 0
  for (const { text, startMs } of cues) {
    const endMs = Math.min(...stops.filter(stop => stop > startMs))
    if (startMs > at) stretches.push({ text: '', ms: startMs - at })
    stretches.push({ text, ms: endMs - startMs })
    at = endMs
  }
  if (durationMs > at) stretches.push({ text: '', ms: durationMs - at })

  await fs.mkdir(dir, { recursive: true })
  const images = new Map<string, string>()
  for (const { text } of stretches) {
    if (images.has(text)) continue
    const image = path.join(dir, `${images.size}.png`)
    await setText(page, text)
    await page.screenshot({ path: image })
    images.set(text, image)
  }
  const lines = stretches.map(({ text, ms }) => `file '${images.get(text)}'\nduration ${(ms / 1000).toFixed(3)}`)
  // The concat demuxer drops the last duration without the image repeated
  lines.push(`file '${images.get(stretches.at(-1)!.text)}'`)
  const list = path.join(dir, 'band.txt')
  await fs.writeFile(list, `${lines.join('\n')}\n`)
  return list
}

export type Band = Awaited<ReturnType<typeof openBand>>

// The captions' band below the video, drawn as an ffmpeg concat list of images
export const openBand = async (browser: Browser, width: number) => {
  const page = await drawPage(browser, width)
  return {
    assertFits: async (text: string) => {
      if ((await setText(page, text)) > LINE_HEIGHT * MAX_LINES + 1)
        throw new Error(`Caption is longer than ${MAX_LINES} lines, split it into two captions: ${text}`)
    },
    draw: (options: Parameters<typeof drawBand>[1]) => drawBand(page, options),
    close: () => page.close(),
  }
}
