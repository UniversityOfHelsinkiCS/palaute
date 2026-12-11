import { PAGE_WIDTHS } from '../../../../../components/common/PageLayout'

// Within the 32px padding on each side of the tab panels
export const MAX_WIDTH = PAGE_WIDTHS.narrow - 64

const QUESTION_SHARE = 0.32
const QUESTION_MAX = '22rem'
export const COLUMN_GAP = 2
// Between the question and its answers
export const SECTION_GAP = 3

// Shared by the question blocks and the Likert table so that their columns line up
export const QUESTION_ROW_SX = {
  display: 'grid',
  alignItems: 'start',
  columnGap: SECTION_GAP,
  rowGap: 1.5,
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr)',
    md: `minmax(0, min(${QUESTION_SHARE * 100}%, ${QUESTION_MAX})) minmax(0, 1fr)`,
  },
  // Firefox can't split a grid across pages, overflowing it onto what follows
  '@media print': { display: 'block', '& > * + *': { mt: 1.5 } },
}

// Firefox ignores break-after: avoid, so the box takes along room for the start of what follows
const KEPT_ROOM = '5rem'
export const KEEP_WITH_NEXT_SX = {
  '@media print': { breakInside: 'avoid', breakAfter: 'avoid', pb: KEPT_ROOM, mb: `-${KEPT_ROOM}` },
}

// As wide as beside the question at MAX_WIDTH, also when under it on narrow screens
const ANSWER_MAX_WIDTH = `calc(${MAX_WIDTH}px - min(${MAX_WIDTH * QUESTION_SHARE}px, ${QUESTION_MAX}) - ${SECTION_GAP * 8}px)`
export const ANSWER_SX = { minWidth: 0, maxWidth: ANSWER_MAX_WIDTH }

// Answers end at one line, their numbers or actions going right of it
const NUMBER_COLUMN_WIDTHS = ['2.5rem', '3rem']
export const ANSWER_COLUMNS = `minmax(0, 1fr) ${NUMBER_COLUMN_WIDTHS.join(' ')}`
// On narrow screens the number columns fit their content, so rows of separate grids line up only if their numbers do
export const ANSWER_GRID_SX = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr) auto auto', md: ANSWER_COLUMNS },
  columnGap: COLUMN_GAP,
}
export const NUMBER_SX = { textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }

// From the right edge to the line, COLUMN_GAP being in theme spacing units of 8px
export const CHART_END = `calc(${NUMBER_COLUMN_WIDTHS.join(' + ')} + ${COLUMN_GAP * 2 * 8}px)`
// On narrow screens the chart has no room beside it, but stays as wide as it is with it
export const CHART_SX = {
  pr: { md: CHART_END },
  maxWidth: { xs: `calc(${ANSWER_MAX_WIDTH} - ${CHART_END})`, md: 'none' },
}

export const BLOCK_CLASS = 'result-block'

// Follow-ups and their headings stay with their parent, without a line between them
export const FOLLOW_UP_CLASS = 'result-follow-up'
