import React, { useCallback, useEffect, useLayoutEffect, useRef, useState, Suspense } from "react";
import {
  ThemeProvider,
  CssBaseline,
  Box,
  CircularProgress,
  useMediaQuery,
} from "@mui/material";
import { theme } from "../../theme/theme";
import {
  BrowserRouter,
  Routes,
  Route,
  useSearchParams,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";
import { Helmet, HelmetProvider } from "react-helmet-async";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { AuthInitializer } from "../AuthInitializer";
import { LocationInitializer } from "../LocationInitializer";
import { PwaUpdatePrompt } from "../PwaUpdatePrompt/PwaUpdatePrompt";
import { PushNotificationToast } from "../PushNotificationToast/PushNotificationToast";
import Header from "../Header/Header";
import { BottomTabBar } from "../BottomTabBar/BottomTabBar";
import { HomePage } from "../HomePage/HomePage";
// import { FamiliesPage } from "../FamiliesPage/FamiliesPage"; // Lazy loaded
import { BusinessPage } from "../BusinessPage/BusinessPage";
import { BusinessProfilePage } from "../BusinessProfilePage/BusinessProfilePage";
import { ProfessionProfilePage } from "../ProfessionProfilePage/ProfessionProfilePage";
import { BiodataPage } from "../BiodataPage/BiodataPage";
import { FamousPage } from "../FamousPage/FamousPage";
// Route is disabled but the import is kept so restoring Contact is a one-line change.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { ContactPage } from "../Contact/ContactPage";
import { AboutPage } from "../AboutPage/AboutPage";
import { FAQPage } from "../FAQ/FAQPage";
import { Footer } from "../Footer/Footer";
import { DebugPage } from "../DebugPage/DebugPage";
import { AdminManagement } from "../AdminManagement/AdminManagement";
import { AdminUserAccessPage } from "../AdminManagement/AdminUserAccessPage";
import { ErrorBoundary } from "../ErrorBoundary/ErrorBoundary";
import { LoginPage } from "../LoginPage/LoginPage";
import { LoginModalProvider } from "../context/LoginModalContext";
import CelebrationPage from "../CelebrationPage/CelebrationPage";
import { NotificationPromptProvider } from "../context/NotificationPromptContext";
import {
  TreeFullscreenProvider,
  useTreeFullscreen,
} from "../context/TreeFullscreenContext";
import { ProfilePage } from "../ProfilePage/ProfilePage";
import { PrivacyPolicyPage } from "../PrivacyPolicyPage/PrivacyPolicyPage";
import { DeleteAccountPage } from "../DeleteAccount/DeleteAccountPage";
import { ChildSafetyPage } from "../ChildSafetyPage/ChildSafetyPage";
import { TermsPage } from "../TermsPage/TermsPage";
import { LocationsPage } from "../LocationsPage/LocationsPage";
import { PendingRequestsPage } from "../PendingRequestsPage";
import { UserOnboardingPage } from "../UserOnboardingPage";
import { UserOnboardingRouteGuard } from "../UserOnboardingRouteGuard";
import { RequireAuth } from "../RequireAuth/RequireAuth";
import { BlockedScreen } from "../BlockedScreen/BlockedScreen";
import { useAuth } from "../hooks/useAuth";
import { resolveDefaultFamilyTreePath } from "../../utils/defaultFamilyTreeNavigation";
import { ComingSoonPage } from "../ComingSoon/ComingSoonPage";
import { PhotosPage } from "../PhotosPage/PhotosPage";
import { shouldShowComingSoon } from "../../utils/comingSoon";

// Lazy load FamiliesPage
const FamiliesPage = React.lazy(() =>
  import("../FamiliesPage/FamiliesPage").then((module) => ({
    default: module.FamiliesPage,
  })),
);

// The phone's tree list (the Families tab). Small, but it pulls in the
// create-tree dialog, so it loads on demand like the tree page.
const TreeListPage = React.lazy(() =>
  import("../FamiliesPage/TreeListPage").then((module) => ({
    default: module.TreeListPage,
  })),
);

/**
 * `/families` query parameters that start a specific flow on the tree page —
 * an invite, the setup wizard, a person to focus. With any of these the URL is
 * a destination, not "show me my trees", so the phone skips the list.
 */
const FAMILIES_FLOW_PARAMS = ["tree", "personId", "inviteToken", "setup", "createRoot"];

/** The production origin; canonical URLs always point here, even on dev. */
const CANONICAL_ORIGIN = "https://kinvia.in";

/**
 * The page's canonical URL (and og:url): the production origin plus this
 * route's path, without the query string — "?tree=…" and the like are the same
 * page in a different state, not separate pages to index.
 */
const CanonicalUrl: React.FC = () => {
  const { pathname } = useLocation();
  const href = `${CANONICAL_ORIGIN}${pathname === "/" ? "/" : pathname.replace(/\/+$/, "")}`;
  return (
    <Helmet>
      <link rel="canonical" href={href} />
      <meta property="og:url" content={href} />
    </Helmet>
  );
};

/** Routes that are their own full-screen flow and get no tab bar. */
const TABLESS_ROUTES = ["/onboarding", "/login"];

function AppContent() {
  const { isFullscreen: isTreeFullscreen } = useTreeFullscreen();
  console.log("AppContent: Rendering");
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  // Bumped when a notification is opened: re-keys <Routes> so the target page
  // mounts fresh and refetches — a tap often lands on a page that was already
  // open, which would otherwise keep showing what it loaded before.
  const [routeKey, setRouteKey] = useState(0);
  const openFromNotification = useCallback(
    (path: string) => {
      navigate(path);
      setRouteKey((key) => key + 1);
    },
    [navigate],
  );
  const { currentUser, userProfile, loading, initialized, hadSession } = useAuth();
  // Same hint the header uses: a returning user gets the signed-in shell
  // straight away rather than once Firebase restores the session.
  const showAuthedShell = initialized ? !!currentUser : hadSession;
  const treeId = searchParams.get("tree") || "";

  // Below md the app is laid out for a phone: bottom tabs, a tree list on the
  // Families tab, and the tree itself full screen. `noSsr` makes the first
  // render already know, so /families doesn't start the desktop redirect
  // before the media query settles.
  const isCompactNav = useMediaQuery(theme.breakpoints.down("md"), { noSsr: true });
  const onFamilies = location.pathname === "/families";
  const showTreeList =
    isCompactNav && onFamilies && !FAMILIES_FLOW_PARAMS.some((key) => searchParams.has(key));
  // A tree on a phone gets the whole screen: no app header, no tabs. Its own
  // top bar has the way back to the list.
  const isPhoneTreeView = isCompactNav && onFamilies && !showTreeList;
  // Signed-out visitors get no tabs: three of the four (Business, Families,
  // Photos) are sign-in walls for them, and the landing page has one job.
  const showTabs =
    showAuthedShell &&
    isCompactNav &&
    !isPhoneTreeView &&
    !isTreeFullscreen &&
    !TABLESS_ROUTES.some(
      (path) => location.pathname === path || location.pathname.startsWith(`${path}/`),
    );

  // Pages scroll inside the shell below, not the window, so the browser never
  // resets it: a page opened from halfway down a list would open halfway down.
  // Start each newly opened page at the top; Back (POP) is left alone.
  const scrollShellRef = useRef<HTMLDivElement | null>(null);
  const navigationType = useNavigationType();
  useLayoutEffect(() => {
    if (navigationType !== "POP") scrollShellRef.current?.scrollTo({ top: 0 });
  }, [location.pathname, navigationType]);

  // The footer is shown on standard content pages. It's hidden on full-screen
  // / self-managed-height routes: the tree view (/families), the photos page
  // (/photos — also has its own fixed FAB, same reason), onboarding, and the
  // login screen, where a scrolling footer would get in the way.
  const footerHiddenRoutes = ["/families", "/photos", "/onboarding", "/login"];
  const showFooter = !footerHiddenRoutes.some(
    (path) => location.pathname === path || location.pathname.startsWith(`${path}/`),
  );

  const setTreeId = useCallback(
    (value: string, options?: { personId?: string | null }) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        const currentTreeId = prev.get("tree") || "";
        const isSameTree = value === currentTreeId;

        if (value) {
          next.set("tree", value);
        } else {
          next.delete("tree");
          next.delete("personId");
          return next;
        }

        if (options) {
          if (options.personId) {
            next.set("personId", options.personId);
          } else {
            next.delete("personId");
          }
        } else if (!isSameTree) {
          next.delete("personId");
        }

        return next;
      });
    },
    [setSearchParams],
  );

  useEffect(() => {
    // Prefetch FamiliesPage code in background after initial load
    const timer = setTimeout(() => {
      import("../FamiliesPage/FamiliesPage");
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (location.pathname !== "/families" || treeId || !currentUser) {
      return;
    }
    // The phone shows the tree list here instead of jumping into one tree.
    if (showTreeList) {
      return;
    }

    let active = true;
    resolveDefaultFamilyTreePath().then((targetPath) => {
      if (active && targetPath !== "/families") {
        navigate(targetPath, { replace: true });
      }
    });

    return () => {
      active = false;
    };
  }, [currentUser, location.pathname, navigate, treeId, showTreeList]);

  const onChange = useCallback(
    (value: string) => {
      setTreeId(value);
    },
    [setTreeId],
  );

  // A blocked user stays authenticated (so we can read the flag from /api/auth/me)
  // but must not see the app — replace everything with a blocked message.
  if (!loading && currentUser && userProfile?.isBlocked) {
    return (
      <>
        <Header locked />
        <BlockedScreen reason={userProfile.blockedReason} />
      </>
    );
  }

  console.log("AppContent: About to return JSX");
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        // dynamic viewport height for mobile browsers
        minHeight: "-webkit-fill-available",
        "@media (min-height: 0)": {
          height: "100dvh",
        },
      }}
    >
      <CanonicalUrl />
      <UserOnboardingRouteGuard />
      <PushNotificationToast onOpen={openFromNotification} />
      {!isTreeFullscreen && !isPhoneTreeView && <Header />}
      <Box sx={{ flex: 1, minHeight: 0, display: "flex", width: "100%" }}>
        <Box
          ref={scrollShellRef}
          sx={{
            flex: 1,
            minHeight: 0,
            width: "100%",
            // Contain page scrolling here so the shell stays viewport-height and
            // the header above never scrolls off — i.e. a sticky navbar. Pages
            // that manage their own height (e.g. FamiliesPage) fit exactly and
            // don't gain a second scrollbar.
            overflowY: "auto",
            overflowX: "hidden",
          }}
        >
          <Box
            sx={
              showFooter
                ? {
                    // Content pages: column layout so the footer can sit at the
                    // bottom (grows past the viewport when content is tall).
                    display: "flex",
                    flexDirection: "column",
                    minHeight: "100%",
                  }
                : {
                    // Full-height pages (e.g. FamiliesPage) manage their own
                    // height — give a definite 100% so height:100% resolves and
                    // the page isn't shrunk to content height.
                    height: "100%",
                  }
            }
          >
            <ErrorBoundary>
              <Routes key={routeKey}>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/onboarding" element={<UserOnboardingPage />} />
              <Route
                path="/families"
                element={
                  <Suspense
                    fallback={
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "center",
                          alignItems: "center",
                          height: "100vh",
                        }}
                      >
                        <CircularProgress />
                      </Box>
                    }
                  >
                    {showTreeList ? (
                      <TreeListPage />
                    ) : (
                      <FamiliesPage
                        treeId={treeId}
                        setTreeId={setTreeId}
                        onSourceChange={onChange}
                        onCreate={(id) => {
                          onChange(id);
                        }}
                      />
                    )}
                  </Suspense>
                }
              />
              <Route
                path="/business"
                element={
                  <RequireAuth>
                    <BusinessPage />
                  </RequireAuth>
                }
              />
              {/* A single business is public, like its search result: businesses
                  are listed to be found, and the page carries no personal data
                  about the owner. */}
              <Route path="/business/:businessId" element={<BusinessProfilePage />} />
              {/* Unauthenticated like the business profile: the service decides
                  what a given viewer may see and returns 404 when the answer is
                  "nothing", so the route itself needs no guard. */}
              <Route path="/profession/:peopleId" element={<ProfessionProfilePage />} />
              <Route
                path="/biodata/:personId"
                element={
                  <RequireAuth>
                    <BiodataPage />
                  </RequireAuth>
                }
              />
              {/* A celebration is the one page built to be forwarded, so it
                  is unauthenticated by design. The server tiers the payload:
                  family get the lineage panels, everyone else gets the card,
                  the guestbook and a box to write in. Both the id form and the
                  person/occasion form land here. */}
              <Route path="/celebration" element={<CelebrationPage />} />
              <Route path="/celebration/:eventId" element={<CelebrationPage />} />
              <Route path="/famous" element={<FamousPage />} />
              <Route
                path="/photos"
                element={
                  <RequireAuth>
                    <PhotosPage />
                  </RequireAuth>
                }
              />
              {/* Contact page hidden for now — route disabled so it's unreachable.
                  ContactPage import kept so restoring is a one-line uncomment. */}
              {/* <Route path="/contact" element={<ContactPage />} /> */}
              <Route path="/about" element={<AboutPage />} />
              <Route path="/faq" element={<FAQPage />} />
              <Route path="/admin" element={<AdminManagement />} />
              <Route path="/admin/users/:userId" element={<AdminUserAccessPage />} />
              <Route path="/debug" element={<DebugPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/profile/person/:personId" element={<ProfilePage />} />
              <Route path="/requests" element={<PendingRequestsPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
              <Route path="/delete-account" element={<DeleteAccountPage />} />
              <Route path="/child-safety" element={<ChildSafetyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/locations" element={<LocationsPage />} />
            </Routes>
            </ErrorBoundary>
            {showFooter && <Footer />}
          </Box>
        </Box>
      </Box>
      {showTabs && <BottomTabBar />}
    </Box>
  );
}

export default React.memo(function App() {
  console.log("App component: Starting to render");

  // Pre-launch gate: render ONLY the launching-soon page — no router, no auth,
  // no data fetching. Flip VITE_COMING_SOON to false at launch.
  if (shouldShowComingSoon()) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <ComingSoonPage />
      </ThemeProvider>
    );
  }

  try {
    return (
      <HelmetProvider>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <AuthInitializer>
              <LocationInitializer>
                {/*
                  The Router wraps the providers, not just the routes.

                  `LoginModalProvider` renders the login modal as a sibling of
                  its children, so with the Router *inside* the provider that
                  modal sat outside the Router entirely — and `PhoneOtpForm`
                  links to Terms and Privacy with a router <Link>. Opening the
                  modal therefore crashed the app with "Cannot destructure
                  property 'basename' of React.useContext(...) as it is null".

                  It only surfaced once a signed-out visitor had a reason to
                  open the modal from a page (reacting or replying on a
                  celebration); before that, signing in meant navigating to
                  /login, which is inside the Router and fine.

                  None of these providers use router hooks, so hoisting the
                  Router above them only ever adds context.
                */}
                <BrowserRouter>
                  <LoginModalProvider>
                    <NotificationPromptProvider>
                      <TreeFullscreenProvider>
                        <AppContent />
                        <PwaUpdatePrompt />
                      </TreeFullscreenProvider>
                    </NotificationPromptProvider>
                  </LoginModalProvider>
                </BrowserRouter>
              </LocationInitializer>
            </AuthInitializer>
          </LocalizationProvider>
        </ThemeProvider>
      </HelmetProvider>
    );
  } catch (error) {
    console.error("App component error:", error);
    throw error;
  }
});
