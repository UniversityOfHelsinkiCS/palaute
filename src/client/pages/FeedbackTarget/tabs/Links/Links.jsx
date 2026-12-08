import { Box, Typography } from '@mui/material'

import { LoadingProgress } from '../../../../components/common/LoadingProgress'
import useFeedbackTargetUsers from '../../../../hooks/useFeedbackTargetUsers'
import { basePath } from '../../../../util/common'
import useFeedbackTargetId from '../../useFeedbackTargetId'

const Links = () => {
  const id = useFeedbackTargetId()

  const { isLoading, users } = useFeedbackTargetUsers(id)

  if (isLoading) {
    return <LoadingProgress />
  }

  const sortedUsers = users.sort((a, b) => a.lastName?.localeCompare(b.lastName) ?? 0)

  return (
    <Box id="feedback-target-tab-content" sx={{ display: 'flex', flexWrap: 'wrap' }}>
      <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 'medium' }}>
        Students and their respective feedback links
      </Typography>
      {sortedUsers.map(user => (
        <Box key={user.studentNumber} sx={{ mt: 2 }}>
          <Typography variant="body1" component="p">
            {user.firstName} {user.lastName}
          </Typography>
          <Typography
            variant="body2"
            component="p"
            data-testid={`noad-token-${user.studentNumber}`}
            sx={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}
          >
            {`${window.location.origin}${basePath}/noad/token/${user.token}`}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

export default Links
