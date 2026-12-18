import type { Question, QuestionCondition } from '@common/types/question'
import type { ReactNode } from 'react'

import { LIKERT_VALUES } from '@common/questionConditions'
import { CallSplit } from '@mui/icons-material'
import { Box, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { getLanguageValue } from '../../../../../util/languageUtils'
import { BLOCK_CLASS, FOLLOW_UP_CLASS } from './layout'

// The follow-ups are indented by this, with the icon hanging to the left of their heading
const INDENT = 4

export const FollowUpGroups = ({ children }: { children: ReactNode }) => (
  <Box
    component="ul"
    className={`${BLOCK_CLASS} ${FOLLOW_UP_CLASS}`}
    sx={{ listStyle: 'none', m: 0, pl: INDENT, '& > li + li': { mt: 5 } }}
  >
    {children}
  </Box>
)

type FollowUpGroupProps = {
  parent: Question
  condition: QuestionCondition
  shownCount?: number
  children: ReactNode
}

export const FollowUpGroup = ({ parent, condition, shownCount, children }: FollowUpGroupProps) => {
  const { t, i18n } = useTranslation()
  const options =
    parent.type === 'LIKERT'
      ? LIKERT_VALUES.map(value => ({ id: value, label: value === '0' ? t('feedbackView:dontKnowOption') : value }))
      : (parent.type === 'TEXT' ? [] : (parent.data.options ?? [])).map(option => ({
          id: option.id,
          label: getLanguageValue(option.label, i18n.language) ?? '',
        }))
  const labels = options.filter(option => condition.optionIds.includes(option.id)).map(option => option.label)
  const parts = new Intl.ListFormat(i18n.language, { type: 'disjunction' }).formatToParts(labels)

  return (
    <Box component="li">
      <Typography
        variant="body1"
        color="textSecondary"
        sx={{ display: 'flex', ml: -INDENT, mb: 2, '@media print': { breakAfter: 'avoid' } }}
      >
        <Box sx={{ width: theme => theme.spacing(INDENT), flex: 'none', display: 'flex' }}>
          <CallSplit fontSize="small" aria-hidden="true" sx={{ mt: '2px', transform: 'rotate(90deg)' }} />
        </Box>
        <span>
          {t('questionResults:followUpRespondents')}{' '}
          {parts.map((part, index) =>
            part.type === 'element' ? (
              <Box key={`${part.type}-${index}`} component="b" sx={{ color: 'text.primary' }}>
                {part.value}
              </Box>
            ) : (
              part.value
            )
          )}
          {shownCount !== undefined && ` (${shownCount})`}
        </span>
      </Typography>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          rowGap: 4,
        }}
      >
        {children}
      </Box>
    </Box>
  )
}
