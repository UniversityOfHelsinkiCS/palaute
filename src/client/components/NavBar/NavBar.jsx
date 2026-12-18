import { PersonOutlined } from '@mui/icons-material'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import MailOutlineIcon from '@mui/icons-material/MailOutline'
import MenuIcon from '@mui/icons-material/Menu'
import {
  AppBar,
  Toolbar,
  Button,
  Menu,
  MenuItem,
  IconButton,
  Divider,
  ButtonBase,
  Box,
  Badge,
  GlobalStyles,
  Link as MuiLink,
} from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import { uniq } from 'lodash-es'
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, matchPath } from 'react-router-dom'

import useAuthorizedUser from '../../hooks/useAuthorizedUser'
import useFeedbackTargetsForStudent from '../../hooks/useFeedbackTargetsForStudent'
import useHeaderHeight, { HEADER_BOTTOM } from '../../hooks/useHeaderHeight'
import useIsMobile from '../../hooks/useIsMobile'
import useLocalStorageState from '../../hooks/useLocalStorageState'
import useNorppaFeedbackCount from '../../hooks/useNorppaFeedbackCount'
import { focusIndicatorStyle, focusPageStart } from '../../util/accessibility'
import { LANGUAGES, PUBLIC_COURSE_BROWSER_ENABLED } from '../../util/common'
import Banner from '../common/Banner'
import { PAGE_GUTTERS, PAGE_WIDTHS } from '../common/PageLayout'
import Logo from './Logo'
import { NavBarDecoration, navBarSx, NavLabel } from './themes'
import UserPermissionsWindow from './UserPermissionsWindow'
import useWaitingFeedbackCount from './useWaitingFeedbackCount'
import { handleLogout } from './utils'

const whiteFocusIndicatorStyle = focusIndicatorStyle({ color: 'white' })
const menuItemFocusIndicatorStyle = focusIndicatorStyle()

const styles = {
  // Aligned with the page, but grows past it before the links wrap to a second row
  toolbarWidth: {
    width: 'fit-content',
    minWidth: `min(${PAGE_WIDTHS.wide}px, 100%)`,
    maxWidth: '100%',
    mx: 'auto',
  },
  toolbar: {
    display: 'flex',
    width: '100%',
    '@media print': {
      display: 'none',
    },
    padding: '0.5rem 0 0.5rem 0',
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    color: 'inherit',
    textDecoration: 'none',
    marginRight: '0.1rem',
    fontWeight: theme => theme.typography.fontWeightMedium,
    padding: '7px 12px',
    backgroundColor: 'rgba(255, 255, 255, 0)',
    transition: 'background-color 0.1s',
    borderRadius: '0.5rem',
    minWidth: 'max-content',
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.22)',
    },
    ...whiteFocusIndicatorStyle,
  },
  activeLink: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  linkContainer: {
    display: 'flex',
    flexGrow: 1,
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.5rem',
    paddingRight: '1rem',
    marginRight: 'auto',
  },
  menuButton: {
    display: 'flex',
    minWidth: 'max-content',
    marginLeft: 'auto',
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.22)',
    },
    ...whiteFocusIndicatorStyle,
  },
  languageMenuDivider: {
    margin: theme => theme.spacing(1, 0),
  },
  norppaFeedback: {
    background: theme => theme.palette.warning.main,
    color: 'black',
    padding: '4px 10px',
    borderRadius: 2,
    fontWeight: 'bold',
    alignItems: 'center',
    display: 'flex',
    '&:hover': {
      background: theme => theme.palette.warning.light,
    },
    ...whiteFocusIndicatorStyle,
  },
  activeItem: {
    color: theme => theme.palette.primary.main,
    fontWeight: theme => theme.typography.fontWeightMedium,
  },
  skipLink: {
    position: 'fixed',
    top: 0,
    left: 0,
    zIndex: 1300,
    p: 2,
    bgcolor: '#01263a',
    color: 'white',
    // Hide visually but keep focusable
    transform: 'translateY(-100%)',
    '&:focus': {
      transform: 'translateY(0)',
      outline: '2px solid #fff',
    },
  },
}

const NavLabelWrapper = ({ renderBadge, children }) => {
  const { t } = useTranslation()

  const baseElement = (
    <NavLabel fontWeight="fontWeightMedium" fontSize={15} mx={1}>
      {children}
    </NavLabel>
  )

  if (renderBadge) {
    return (
      <Badge
        data-testid="navbar-notification-badge"
        aria-label={t('navBar:badgeLabel')}
        color="secondary"
        variant="dot"
      >
        {baseElement}
      </Badge>
    )
  }

  return baseElement
}

const skipToContent = event => {
  const main = document.getElementById('main-content')
  if (!main) return

  event.preventDefault()
  main.scrollIntoView()

  const target = main.querySelector('h1') ?? main

  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1')
    target.style.outline = 'none'
    target.addEventListener(
      'blur',
      () => {
        target.removeAttribute('tabindex')
        target.style.removeProperty('outline')
      },
      { once: true }
    )
  }
  target.focus({ preventScroll: true })

  if (target !== main) {
    target.animate(
      [
        { backgroundColor: 'transparent' },
        { backgroundColor: 'rgba(18, 76, 140, 0.2)', offset: 0.2 },
        { backgroundColor: 'transparent' },
      ],
      { duration: 2000, easing: 'ease-in-out' }
    )
  }
}

const NavBar = ({ guest = false, reloadHome = false }) => {
  const menuButtonRef = useRef()
  const { pathname } = useLocation()
  const { t, i18n } = useTranslation()
  const isMobile = useIsMobile()
  useHeaderHeight()
  const { feedbackTargets } = useFeedbackTargetsForStudent({ enabled: !guest })
  const { authorizedUser } = useAuthorizedUser({ enabled: !guest })
  const [seenBannerIds, setSeenBannerIds] = useLocalStorageState('seen-banner-ids', [])

  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonId = useId()
  const [permissionsWindowOpen, setPermissionsWindowOpen] = useState(false)

  const isStudent = Boolean(
    feedbackTargets?.waiting?.length || feedbackTargets?.given?.length || feedbackTargets?.ended?.length
  )
  const isAdminUser = authorizedUser?.isAdmin ?? false

  const { norppaFeedbackCount, isLoading } = useNorppaFeedbackCount({
    enabled: isAdminUser,
  })
  const { waitingFeedbackCount } = useWaitingFeedbackCount({
    enabled: isStudent,
  })

  const preferences = authorizedUser?.preferences ?? {}
  const courseSummaryIsAccessible = preferences?.hasSummaryAccess ?? false
  const myCoursesIsAccessible = preferences?.hasMyTeachingAccess ?? false
  const userOrganisations = authorizedUser?.organisations ?? []
  const hasOrganisationAccess = userOrganisations.length > 0
  const allOrganisationsAreProgrammes =
    hasOrganisationAccess &&
    userOrganisations.every(({ organisation }) => /^\d{3}-[MK]\d{3,4}$/.test(organisation.code))

  const organisationsNavLabel = () => {
    if (!allOrganisationsAreProgrammes) return 'navBar:myOrganisations'
    return 'navBar:myProgrammes'
  }

  const handleCloseMenu = () => {
    setMenuOpen(false)
  }

  const handleOpenMenu = () => {
    setMenuOpen(true)
  }

  const handleBannerClose = id => {
    const newIds = uniq((seenBannerIds ?? []).concat(id))
    setSeenBannerIds(newIds)
  }

  const fullName = [authorizedUser?.firstName, authorizedUser?.lastName].filter(Boolean).join(' ')

  const menuLabel = fullName || t('navBar:nameFallback')

  const menuButtonProps = {
    onClick: handleOpenMenu,
    ref: menuButtonRef,
    id: menuButtonId,
    'aria-controls': 'navBarMenu',
    'aria-haspopup': 'true',
    'aria-expanded': menuOpen,
  }

  const desktopMenuButton = (
    <Button
      color="inherit"
      endIcon={<KeyboardArrowDownIcon />}
      sx={styles.menuButton}
      {...menuButtonProps}
      disableRipple
    >
      <PersonOutlined />
      <NavLabel fontSize={14} ml={1}>
        {menuLabel}
      </NavLabel>
    </Button>
  )

  const mobileMenuButton = (
    <IconButton
      color="inherit"
      sx={styles.menuButton}
      aria-label={menuLabel}
      {...menuButtonProps}
      size="large"
      disableRipple
    >
      <MenuIcon />
    </IconButton>
  )

  const links = [
    hasOrganisationAccess && {
      label: t(organisationsNavLabel()),
      to: '/my-organisations',
    },
    myCoursesIsAccessible && {
      label: t('navBar:myCourses'),
      to: '/courses',
    },
    courseSummaryIsAccessible && {
      label: t('navBar:courseSummary'),
      to: '/course-summary',
    },
    isStudent && {
      label: t('navBar:myFeedbacks'),
      to: '/feedbacks',
      badgeCount: waitingFeedbackCount,
    },
    PUBLIC_COURSE_BROWSER_ENABLED &&
      (isStudent || (authorizedUser && !authorizedUser.isEmployee)) && {
        label: t('navBar:browseCourses'),
        to: '/search',
      },
    !guest && {
      label: t('navBar:feedback'),
      to: '/norppa-feedback',
    },
    isAdminUser && {
      label: t('navBar:admin'),
      to: '/admin/users',
    },
  ]
    .filter(Boolean)
    .map(link => ({
      ...link,
      active: matchPath({ path: `${link.to}/*` }, pathname),
    }))

  const navBarLinks = (
    <Box component="nav" role="navigation" data-testid="navbar-links" sx={styles.linkContainer}>
      {links.map(({ label, to, badgeCount, active }) => (
        <ButtonBase
          data-testid={`navbar-link-${label}`}
          component={Link}
          key={label}
          sx={[styles.link, active && styles.activeLink]}
          to={to}
          disableRipple
          onClick={focusPageStart}
        >
          <NavLabelWrapper renderBadge={badgeCount}>{label}</NavLabelWrapper>
        </ButtonBase>
      ))}
      {isAdminUser && !isLoading && !!norppaFeedbackCount.count && (
        <Button
          component={Link}
          to="/admin/feedback"
          sx={styles.norppaFeedback}
          endIcon={<MailOutlineIcon fontSize="small" />}
          disableRipple
        >
          {norppaFeedbackCount.count}
        </Button>
      )}
    </Box>
  )

  const mobileMenuLinks = links.map(({ label, to }, index) => (
    <MenuItem key={index} component={Link} to={to} sx={menuItemFocusIndicatorStyle}>
      {label}
    </MenuItem>
  ))

  const changeLanguage = lang => {
    i18n.changeLanguage(lang)
    handleCloseMenu()
  }

  const menu = (
    <Menu
      id="navBarMenu"
      anchorEl={() => menuButtonRef.current}
      keepMounted
      open={menuOpen}
      onClose={handleCloseMenu}
      slotProps={{ paper: { sx: { p: 1 } }, list: { 'aria-labelledby': menuButtonId, sx: { padding: '4px 0' } } }}
    >
      {LANGUAGES.map(l => (
        <MenuItem
          key={l}
          sx={[menuItemFocusIndicatorStyle, i18n.language === l && styles.activeItem]}
          onClick={() => changeLanguage(l)}
        >
          <span aria-hidden="true">{l.toUpperCase()}</span>
          <span style={{ ...visuallyHidden, width: '0px', height: '0px' }}>{t(`common:languageMenu:${l}`)}</span>
        </MenuItem>
      ))}
      {!guest && <Divider component="li" sx={styles.languageMenuDivider} />}
      {!guest && isMobile && mobileMenuLinks}
      {!guest && (
        <MenuItem onClick={() => setPermissionsWindowOpen(true)} sx={menuItemFocusIndicatorStyle}>
          {t('navBar:userInformation')}
        </MenuItem>
      )}
      {!guest && <Divider component="li" sx={styles.languageMenuDivider} />}
      {!guest && (
        <MenuItem onClick={handleLogout} sx={menuItemFocusIndicatorStyle}>
          {t('navBar:logOut')}
        </MenuItem>
      )}
    </Menu>
  )

  return (
    <>
      {/* Whatever the browser scrolls into view (focus, the skip link, a screen reader's reading position)
        stops below the sticky header instead of under it */}
      <GlobalStyles styles={{ html: { scrollPaddingTop: HEADER_BOTTOM } }} />
      <Box
        component="header"
        role="banner"
        id="header"
        sx={{ position: 'sticky', top: 0, zIndex: theme => theme.zIndex.appBar }}
      >
        <div
          id="page-start"
          tabIndex="-1"
          style={{ position: 'absolute', inset: '0 auto auto 0', width: 0, height: 0, overflow: 'hidden' }}
        />
        <MuiLink href="#main-content" onClick={skipToContent} sx={styles.skipLink}>
          {t('common:skipToContent')}
        </MuiLink>
        <UserPermissionsWindow isOpen={permissionsWindowOpen} onClose={() => setPermissionsWindowOpen(false)} />
        {menu}
        <AppBar
          component={undefined}
          elevation={0}
          position="relative"
          sx={[
            {
              zIndex: theme => theme.zIndex.drawer + 1,
              background: theme => theme.palette.primary.dark,
              boxShadow: theme => `0px 0px 10px 1px ${theme.palette.primary.main}`,
              borderRadius: 0,
            },
            navBarSx,
          ]}
        >
          <NavBarDecoration />
          <Box sx={{ px: PAGE_GUTTERS }}>
            <Box sx={styles.toolbarWidth}>
              <Toolbar sx={styles.toolbar} disableGutters>
                <Logo guest={guest} reloadHome={reloadHome} />
                {!isMobile && navBarLinks}
                {isMobile ? mobileMenuButton : desktopMenuButton}
              </Toolbar>
            </Box>
          </Box>
        </AppBar>
        {authorizedUser?.banners
          ?.filter(banner => !seenBannerIds?.includes(banner.id))
          ?.map(banner => (
            <Banner banner={banner} language={i18n.language} key={banner.id} onClose={handleBannerClose} />
          ))}
      </Box>
    </>
  )
}

export default NavBar
