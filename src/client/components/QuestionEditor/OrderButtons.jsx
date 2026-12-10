import DownIcon from '@mui/icons-material/KeyboardArrowDown'
import UpIcon from '@mui/icons-material/KeyboardArrowUp'
import { IconButton, Tooltip, Box } from '@mui/material'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { FOCUS_INDICATOR_REACH, focusIndicatorStyle } from '../../util/accessibility'

// aria-disabled, not disabled, so the button keeps focus when the question reaches the top or the bottom
const OrderButton = ({ tooltip, label, disabled, onClick, children }) => {
  const ref = useRef(null)
  const moved = useRef(false)

  // The button moves with its question, so bring it back into view once the questions are in their new order
  useLayoutEffect(() => {
    if (!moved.current) return
    moved.current = false
    ref.current?.scrollIntoView({ block: 'nearest' })
  })

  const handleClick = () => {
    moved.current = true
    onClick()
  }

  return (
    <Tooltip title={tooltip}>
      <IconButton
        ref={ref}
        onClick={disabled ? undefined : handleClick}
        aria-disabled={disabled}
        size="large"
        sx={{
          ...focusIndicatorStyle(),
          scrollMargin: `${FOCUS_INDICATOR_REACH + 4}px`,
          ...(disabled && {
            color: 'action.disabled',
            cursor: 'default',
            '&:hover': { backgroundColor: 'transparent' },
          }),
        }}
        disableFocusRipple
        disableRipple={disabled}
        aria-label={label}
      >
        {children}
      </IconButton>
    </Tooltip>
  )
}

const OrderButtons = ({ onMoveUp, onMoveDown, moveUpDisabled, moveDownDisabled, questionLabel, isText }) => {
  const { t } = useTranslation()

  const moveLabel = (labelKey, fallbackKey) => (questionLabel ? t(labelKey, { label: questionLabel }) : t(fallbackKey))

  return (
    <Box sx={{ display: 'inline-flex' }}>
      <OrderButton
        tooltip={t('questionEditor:moveUp')}
        label={moveLabel(
          isText ? 'questionEditor:moveTextualContentUpLabel' : 'questionEditor:moveQuestionUpLabel',
          'questionEditor:moveUp'
        )}
        disabled={moveUpDisabled}
        onClick={onMoveUp}
      >
        <UpIcon />
      </OrderButton>

      <OrderButton
        tooltip={t('questionEditor:moveDown')}
        label={moveLabel(
          isText ? 'questionEditor:moveTextualContentDownLabel' : 'questionEditor:moveQuestionDownLabel',
          'questionEditor:moveDown'
        )}
        disabled={moveDownDisabled}
        onClick={onMoveDown}
      >
        <DownIcon />
      </OrderButton>
    </Box>
  )
}

export default OrderButtons
