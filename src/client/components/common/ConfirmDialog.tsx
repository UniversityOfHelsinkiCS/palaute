import { Box, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material'
import { ReactNode, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { NorButton } from './NorButton'

type ConfirmDialogProps = {
  open?: boolean
  title: ReactNode
  content: ReactNode
  details?: ReactNode
  confirmLabel: ReactNode
  cancelLabel?: ReactNode
  confirmColor?: 'primary' | 'error'
  onConfirm: () => void
  onClose: () => void
  // Lets the caller move focus somewhere else than the opening button, e.g. when it gets removed
  disableRestoreFocus?: boolean
  onExited?: () => void
  testId?: string
}

const ConfirmDialog = ({
  open = false,
  title,
  content,
  details,
  confirmLabel,
  cancelLabel,
  confirmColor = 'primary',
  onConfirm,
  onClose,
  disableRestoreFocus = false,
  onExited,
  testId,
}: ConfirmDialogProps) => {
  const { t } = useTranslation()
  const titleId = useId()
  const descriptionId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  // MUI reads disableRestoreFocus when the dialog opens, but callers often only know whether to
  // restore focus when it closes. Restore it here instead, using the prop's value at that point.
  const handleExited = () => {
    const opener = openerRef.current
    openerRef.current = null
    if (!disableRestoreFocus && opener?.isConnected) opener.focus()
    onExited?.()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      disableRestoreFocus
      // Show the rest of the page to screen readers again as soon as the dialog starts to close,
      // rather than when its fade-out ends, which is also when focus is moved back to the page
      closeAfterTransition={false}
      slotProps={{
        transition: {
          onEnter: () => {
            openerRef.current = document.activeElement as HTMLElement | null
          },
          // Focus a real control inside the dialog rather than leaving MUI's default focus on the
          // presentational transition wrapper, which never gets the dialog's name announced.
          // Wait until the transition has finished, as Chrome doesn't announce focus moving into
          // a freshly mounted dialog on its first open.
          onEntered: () => cancelRef.current?.focus(),
          onExited: handleExited,
        },
      }}
    >
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        <Box id={descriptionId}>{content}</Box>
        {details}
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1 }}>
        <NorButton data-testid={testId && `${testId}-confirm`} color={confirmColor} onClick={onConfirm}>
          {confirmLabel}
        </NorButton>
        <NorButton data-testid={testId && `${testId}-cancel`} color="cancel" onClick={onClose} ref={cancelRef}>
          {cancelLabel ?? t('common:cancel')}
        </NorButton>
      </DialogActions>
    </Dialog>
  )
}

export default ConfirmDialog
