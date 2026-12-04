import type { User } from '@common/types/user'
import type { SxProps, Theme } from '@mui/material'

import { Chip, Tooltip } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { focusIndicatorStyle } from '../../util/accessibility'
import { mergeSx } from '../../util/sx'

type TeacherChipProps = {
  user: User
  onDelete?: () => void
  tooltip?: string
  outlined?: boolean
  sx?: SxProps<Theme>
  tooltipPlacement: 'bottom' | 'top' | 'left' | 'right'
}

const TeacherChip = ({ user, onDelete, tooltip, outlined, sx, tooltipPlacement }: TeacherChipProps) => {
  const { t } = useTranslation()

  return (
    <Tooltip title={tooltip || user.email} placement={tooltipPlacement} arrow>
      <Chip
        variant={outlined ? 'outlined' : 'filled'}
        label={`${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()}
        aria-label={`${tooltip ?? ''} ${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()}
        aria-description={user.email !== null ? t('common:contactEmailDescription', { email: user.email }) : undefined}
        onDelete={
          onDelete &&
          (e => {
            e?.preventDefault()
            onDelete()
          })
        }
        clickable={user.email !== null}
        component="a"
        href={user.email ? `mailto:${user.email}` : undefined}
        size="small"
        sx={mergeSx(
          {
            margin: '1px',
            fontWeight: 'normal',
            height: 'auto',
            minHeight: '24px',
            '& .MuiChip-label': { whiteSpace: 'normal', py: '2px', ...(onDelete && { paddingLeft: '6px' }) },
          },
          sx,
          focusIndicatorStyle()
        )}
      />
    </Tooltip>
  )
}

export default TeacherChip
