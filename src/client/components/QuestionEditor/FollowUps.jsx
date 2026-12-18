import { LIKERT_VALUES } from '@common/questionConditions'
import { Add, CallSplit, DeleteOutlined, EditOutlined } from '@mui/icons-material'
import {
  Box,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  FormLabel,
  Typography,
} from '@mui/material'
import { useField } from 'formik'
import { createContext, forwardRef, useContext, useId } from 'react'
import { useTranslation } from 'react-i18next'

import { getLanguageValue } from '../../util/languageUtils'
import { useQuestionLanguage } from '../../util/questionLanguageContext'
import { NorButton } from '../common/NorButton'
import OrderButtons from './OrderButtons'
import { TooltipIconButton } from './TooltipIconButton'
import { getQuestionLabel } from './utils'

export const NO_ESCAPE = { interpolation: { escapeValue: false } }

/** The follow-ups of the question being edited, for the option editor */
export const FollowUpsContext = createContext({ followUps: [], onOptionRemoved: () => {} })

export const useFollowUps = () => useContext(FollowUpsContext)

/** The answers a follow-up can depend on, with their labels */
const useConditionOptions = parent => {
  const { t } = useTranslation()
  const language = useQuestionLanguage()

  if (parent?.type === 'LIKERT') {
    return LIKERT_VALUES.map(value => ({ id: value, label: value === '0' ? t('feedbackView:dontKnowOption') : value }))
  }
  return (parent?.data?.options ?? []).map(option => ({
    id: option.id,
    label: getLanguageValue(option.label, language),
  }))
}

// The rows' text lines up with the group heading's text, after its icon
const ROW_INDENT = '42px'

/** A group of follow-ups shown with the same answers, headed by the condition */
export const FollowUpGroup = ({ condition, parent, onAdd, children }) => {
  const { t, i18n } = useTranslation()
  const labels = useConditionOptions(parent)
    .filter(option => condition.optionIds.includes(option.id))
    .map(option => option.label)
  const listFormat = new Intl.ListFormat(i18n.language, { type: 'disjunction' })
  const parts = listFormat.formatToParts(labels)
  const headingId = useId()
  const addButtonId = useId()

  return (
    <Box component="li" sx={{ pb: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, pt: 1.5, px: 2, pb: 0.5 }}>
        <CallSplit
          fontSize="small"
          aria-hidden="true"
          sx={{ mt: '2px', color: 'text.secondary', transform: 'rotate(90deg)' }}
        />
        <Typography id={headingId} color="textSecondary">
          {t('questionEditor:ifAnswerIs')}{' '}
          {parts.map((part, index) =>
            part.type === 'element' ? (
              <Box key={`${part.type}-${index}`} component="b" sx={{ color: 'text.primary' }}>
                {part.value}
              </Box>
            ) : (
              part.value
            )
          )}
        </Typography>
      </Box>
      <Box component="ul" aria-labelledby={headingId} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {children}
      </Box>
      <NorButton
        id={addButtonId}
        color="empty"
        size="small"
        icon={<Add />}
        onClick={onAdd}
        aria-haspopup="true"
        aria-label={t('questionEditor:addFollowUpToGroup', { options: listFormat.format(labels), ...NO_ESCAPE })}
        // The icon lines up with the rows' text
        sx={{ ml: `calc(${ROW_INDENT} - 6px)`, mb: 1, px: 1 }}
      >
        {t('questionEditor:addToGroup')}
      </NorButton>
    </Box>
  )
}

/** A follow-up in its group: label, type and publicity, and its actions */
export const FollowUpRow = ({
  label,
  details,
  onEdit,
  editButtonRef,
  editButtonId,
  editLabel,
  onRemove,
  removeLabel,
  orderButtonsProps,
}) => {
  const { t } = useTranslation()

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: { xs: 'wrap', sm: 'nowrap' },
        alignItems: 'center',
        columnGap: 2,
        py: 0.75,
        pr: 1,
        pl: ROW_INDENT,
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography fontWeight="medium">{label}</Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mt: 0.25 }}>
          {details}
        </Typography>
      </Box>
      <Box sx={{ display: 'flex' }}>
        <TooltipIconButton
          ref={editButtonRef}
          id={editButtonId}
          tooltip={t('common:edit')}
          label={editLabel}
          color="primary"
          onClick={onEdit}
        >
          <EditOutlined />
        </TooltipIconButton>
        <TooltipIconButton
          tooltip={t('questionEditor:removeQuestion')}
          label={removeLabel}
          color="error"
          onClick={onRemove}
        >
          <DeleteOutlined />
        </TooltipIconButton>
        <OrderButtons {...orderButtonsProps} size="medium" />
      </Box>
    </Box>
  )
}

export const ConditionEditor = forwardRef(({ name, parent, showError }, firstCheckboxRef) => {
  const { t } = useTranslation()
  const language = useQuestionLanguage()
  const [field, , helpers] = useField(`${name}.condition.optionIds`)
  const errorId = useId()
  const optionIds = field.value ?? []
  const hasError = showError && optionIds.length === 0
  const options = useConditionOptions(parent)
  const isLikert = parent.type === 'LIKERT'

  const toggle = optionId =>
    helpers.setValue(optionIds.includes(optionId) ? optionIds.filter(id => id !== optionId) : [...optionIds, optionId])

  return (
    <FormControl component="fieldset" error={hasError} sx={{ display: 'flex', mb: 3 }}>
      <FormLabel component="legend" sx={{ color: 'text.primary', fontWeight: 'medium', mb: 0.5 }}>
        {t('questionEditor:conditionLegend', { label: getQuestionLabel(parent, language), ...NO_ESCAPE })}
      </FormLabel>
      <FormGroup row={isLikert}>
        {options.map((option, index) => (
          <FormControlLabel
            key={option.id}
            label={option.label}
            labelPlacement={isLikert ? 'top' : 'end'}
            sx={isLikert ? { mx: 0.5, ml: option.id === '0' ? 2 : 0.5 } : undefined}
            control={
              <Checkbox
                checked={optionIds.includes(option.id)}
                onChange={() => toggle(option.id)}
                slotProps={{
                  input: {
                    ref: index === 0 ? firstCheckboxRef : undefined,
                    'aria-describedby': hasError ? errorId : undefined,
                  },
                }}
              />
            }
          />
        ))}
      </FormGroup>
      {hasError && <FormHelperText id={errorId}>{t('questionEditor:conditionRequired')}</FormHelperText>}
    </FormControl>
  )
})

ConditionEditor.displayName = 'ConditionEditor'

/** Removing a question or option that follow-ups depend on removes them too, unless unchecked */
export const RemoveFollowUpsChoice = ({ intro, count, checked, onChange }) => {
  const { t } = useTranslation()

  return (
    <Box sx={{ mt: 2 }}>
      {intro && <Typography sx={{ mb: 1 }}>{intro}</Typography>}
      <FormControlLabel
        control={<Checkbox checked={checked} onChange={event => onChange(event.target.checked)} />}
        label={t('questionEditor:removeFollowUpsToo', { count })}
      />
      <Typography variant="body2" color="textSecondary" sx={{ ml: 4 }}>
        {t('questionEditor:keepFollowUpsInfo', { count })}
      </Typography>
    </Box>
  )
}

export const FollowUpList = ({ count, children }) => {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <Box sx={{ mt: 2, border: 1, borderColor: 'divider', borderRadius: 3 }}>
      <Typography id={headingId} fontWeight="bold" sx={{ px: 2, pt: 2 }}>
        {t('questionEditor:followUps')} ({count})
      </Typography>
      <Box
        component="ul"
        aria-labelledby={headingId}
        sx={{ listStyle: 'none', m: 0, p: 0, '& > li + li': { borderTop: 1, borderColor: 'divider' } }}
      >
        {children}
      </Box>
    </Box>
  )
}
