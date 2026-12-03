import type { SxProps, Theme } from '@mui/material'
import type { ReactNode } from 'react'

import { NorButton } from '../../../../../components/common/NorButton'
import { keepInPlace } from '../../../../../util/keepInPlace'
import { mergeSx } from '../../../../../util/sx'

type ExpandButtonProps = {
  expanded: boolean
  setExpanded: (expanded: boolean) => void
  controls: string
  sx?: SxProps<Theme>
  children: ReactNode
}

const ExpandButton = ({ expanded, setExpanded, controls, sx, children }: ExpandButtonProps) => (
  <NorButton
    color="empty"
    size="small"
    onClick={event => {
      if (expanded) keepInPlace(event.currentTarget, () => setExpanded(false))
      else setExpanded(true)
    }}
    aria-expanded={expanded}
    aria-controls={controls}
    sx={mergeSx({ ml: -0.5, '@media print': { display: 'none' } }, sx)}
  >
    {children}
  </NorButton>
)

export default ExpandButton
