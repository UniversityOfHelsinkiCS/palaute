import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export type PlacedClip = { path: string; offsetMs: number }

export type VideoInfo = {
  slug: string
  title: string
  url: string
  durationMs: number
  captions: string[]
}

const narrationFilters = (clips: PlacedClip[], durationMs: number) => {
  if (clips.length === 0) return []
  const delayed = clips.map((clip, i) => `[${i + 1}:a]adelay=${clip.offsetMs}:all=1[a${i}]`)
  const mixInputs = clips.map((_, i) => `[a${i}]`).join('')
  return [
    ...delayed,
    `${mixInputs}amix=inputs=${clips.length}:duration=longest:normalize=0,apad=whole_dur=${durationMs}ms[narration]`,
  ]
}

// Stacks the caption band from band.ts under the video and mixes in the narration
export const encodeVideo = async (
  webmPath: string,
  { clips, bandList, trimMs, durationMs }: { clips: PlacedClip[]; bandList: string; trimMs: number; durationMs: number }
) => {
  const mp4Path = webmPath.replace(/\.webm$/, '.mp4')
  const band = clips.length + 1
  const filters = [
    `[${band}:v]fps=25,format=yuv420p[band]`,
    '[0:v][band]vstack=shortest=1[video]',
    // Padded only to the video's length, endless padding overflows ffmpeg's queue next to the band
    ...narrationFilters(clips, durationMs),
  ]
  await execFileAsync('ffmpeg', [
    '-y',
    '-ss',
    (trimMs / 1000).toFixed(3),
    '-i',
    webmPath,
    ...clips.flatMap(clip => ['-i', clip.path]),
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    bandList,
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[video]',
    ...(clips.length ? ['-map', '[narration]', '-c:a', 'aac', '-b:a', '128k'] : []),
    '-shortest',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    mp4Path,
  ])
  await fs.rm(webmPath)
  return mp4Path
}

export const updateIndex = async (dir: string, video: VideoInfo) => {
  const indexPath = path.join(dir, 'index.json')
  let index: VideoInfo[] = []
  try {
    index = JSON.parse(await fs.readFile(indexPath, 'utf8'))
  } catch {
    // The first video of the language
  }
  const videos = [...index.filter(other => other.slug !== video.slug), video]
  videos.sort((a, b) => a.slug.localeCompare(b.slug))
  await fs.writeFile(indexPath, `${JSON.stringify(videos, null, 2)}\n`)
}
