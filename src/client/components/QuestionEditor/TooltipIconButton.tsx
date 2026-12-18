import { IconButton, Tooltip, type IconButtonProps } from '@mui/material'
import { forwardRef } from 'react'

import { focusIndicatorStyle } from '../../util/accessibility'
import { mergeSx } from '../../util/sx'

type TooltipIconButtonProps = IconButtonProps & {
  tooltip: string
  label?: string
}

export const TooltipIconButton = forwardRef<HTMLButtonElement, TooltipIconButtonProps>(
  ({ tooltip, label, sx, ...props }, ref) => (
    <Tooltip title={tooltip}>
      <IconButton
        ref={ref}
        aria-label={label ?? tooltip}
        disableFocusRipple
        sx={mergeSx(focusIndicatorStyle(), sx)}
        {...props}
      />
    </Tooltip>
  )
)
