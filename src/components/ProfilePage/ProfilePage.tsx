import React, { Suspense, useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Box,
  Typography,
  Container,
  Paper,
  Button,
  Grid,
  Alert,
  Avatar,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  List,
  ListItem,
  ListItemText,
  IconButton,
  Chip,
  Stack,
  Tooltip,
  Link,
  Card,
  CardContent,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import CelebrationHistoryCard from "../CelebrationPage/CelebrationHistoryCard";
import { useLoginModal } from "../context/LoginModalContext";
import { useLocations } from "../hooks/useLocations";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import LinkIcon from "@mui/icons-material/Link";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import EmailIcon from "@mui/icons-material/Email";
import PhoneIcon from "@mui/icons-material/Phone";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import { NotificationSettingsCard } from "./NotificationSettingsCard";
import { DeleteAccountButton } from "../DeleteAccount/DeleteAccountButton";
import { useNotificationPrompt } from "../context/NotificationPromptContext";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import NotesOutlinedIcon from "@mui/icons-material/NotesOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import CakeOutlinedIcon from "@mui/icons-material/CakeOutlined";
import WcOutlinedIcon from "@mui/icons-material/WcOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import WorkOutlineOutlinedIcon from "@mui/icons-material/WorkOutlineOutlined";
import SchemaOutlinedIcon from "@mui/icons-material/SchemaOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import { brand } from "../../theme/brand";
import {
  CardHeading,
  FeatureTile,
  InfoTile,
  LineagePath,
  LineageStep,
  ProfileCard,
  SectionHeading,
} from "./ProfileSections";
import { ApiService, LinkRequest } from "../../services/apiService";
import { BusinessFormDialog } from "../Business/BusinessFormDialog";
import { ProfessionFormDialog } from "../ProfessionProfilePage/ProfessionFormDialog";
import { phoneFromCustomFields } from "../Business/businessContact";
import { RichText } from "../common/RichText";
import { formatDisplayDate } from "../../utils/dateFormatter";
import { selectCastes, selectSubCastes } from "../../store/slices/casteSlice";
import {
  fetchMyLocationAccessRequests,
  submitLocationAccessRequest,
} from "../../store/thunks/apiThunks";
import dayjs from "dayjs";
import { routerHistoryState } from "../hooks/useCloseOnBack";
import { readableProfessionProfile } from "../../utils/professionProfile";
import { isMinor } from "../BiodataPage/biodataI18n";
import { SelfLinkConfirmDialog } from "../SelfLink/SelfLinkConfirmDialog";

const ImageCropper = React.lazy(() => import("../ImageCropper/ImageCropper"));
// Desktop picker on every device: the responsive one turns read-only on touch
// screens (calendar only), so typing a date failed on some phones.
const DatePicker = React.lazy(() =>
  import("@mui/x-date-pickers/DesktopDatePicker").then((m) => ({ default: m.DesktopDatePicker })),
);

const BUSINESS_CATEGORY_LABELS: Record<string, string> = {
  retail: "Retail & Shops",
  agriculture: "Agriculture & Farming",
  it: "IT & Technology",
  education: "Education",
  healthcare: "Healthcare",
  engineering: "Engineering & Construction",
  properties: "Properties & Real Estate",
};

const formatBusinessCategory = (category?: string) => {
  if (!category) return null;
  return BUSINESS_CATEGORY_LABELS[category] || category;
};

export const ProfilePage: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const navigate = useNavigate();
  const { personId: routePersonId } = useParams<{ personId?: string }>();
  const dispatch = useAppDispatch();
  const { userProfile, currentUser, updateUserProfile, refreshUserProfile, canEditProfessionProfile } =
    useAuth();
  const { openLoginModal } = useLoginModal();
  const { offerNotifications } = useNotificationPrompt();
  const { locations } = useLocations();
  const castes = useAppSelector(selectCastes);
  const subCastes = useAppSelector(selectSubCastes);
  const [searchParams] = useSearchParams();
  // `?link=1` — arriving from a "link your profile" prompt elsewhere (e.g. the
  // Photos page) opens the tree search straight away instead of making the
  // user find and press "Link My Profile" again.
  const openLinkingOnArrival = searchParams.get("link") === "1";
  const [isLinking, setIsLinking] = useState(openLinkingOnArrival);
  const linkSectionRef = useRef<HTMLDivElement | null>(null);
  const scrolledToLinkRef = useRef(false);
  const linkSectionVisible = Boolean(currentUser && userProfile && !userProfile.peopleId);
  useEffect(() => {
    if (!openLinkingOnArrival || !linkSectionVisible || scrolledToLinkRef.current) return;
    scrolledToLinkRef.current = true;
    linkSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [openLinkingOnArrival, linkSectionVisible]);
  const [searchValue, setSearchValue] = useState("");
  const [selectedPerson, setSelectedPerson] = useState<any | null>(null);
  // Likely matches for "this is me", fetched from the trees the user can see.
  const [linkCandidates, setLinkCandidates] = useState<any[]>([]);
  const [linkCandidatesLoading, setLinkCandidatesLoading] = useState(false);
  const [showManualSearch, setShowManualSearch] = useState(false);
  // Whether this user can open any tree at all. With none, there's nothing to
  // link to yet — finding the family's tree is onboarding's job.
  const [hasAnyTree, setHasAnyTree] = useState<boolean | null>(null);
  const [unlinkConfirmOpen, setUnlinkConfirmOpen] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  // Pending self-link request (account -> tree person) awaiting owner approval.
  const [pendingLinkRequest, setPendingLinkRequest] = useState<LinkRequest | null>(null);
  // Confirmation modal shown before a link request is sent.
  const [linkConfirmOpen, setLinkConfirmOpen] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // New state for Business and Profession
  const [businesses, setBusinesses] = useState<any[]>([]);
  const [personCustomFields, setPersonCustomFields] = useState<
    Record<string, string>
  >({});
  // Dialog State
  const [openProfessionDialog, setOpenProfessionDialog] = useState(false);
  const [professionProfile, setProfessionProfile] = useState<any | null>(null);
  const [openBusinessDialog, setOpenBusinessDialog] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState<any | null>(null);
  const [businessToDelete, setBusinessToDelete] = useState<any | null>(null);
  const [deletingBusiness, setDeletingBusiness] = useState(false);
  const [openEditProfileDialog, setOpenEditProfileDialog] = useState(false);

  // The dialog is fullScreen on mobile, so it should feel like a screen the
  // hardware/gesture back button can dismiss instead of navigating the whole
  // app away while it stays open underneath. Push a history entry while open
  // and treat popstate as "close"; if it's closed some other way (Cancel/Save),
  // consume that entry so back doesn't then require a second press.
  const closedByBackRef = useRef(false);
  useEffect(() => {
    if (!openEditProfileDialog) return;
    closedByBackRef.current = false;
    window.history.pushState({ ...routerHistoryState(), dialog: "edit-profile" }, "");
    const onPopState = () => {
      closedByBackRef.current = true;
      setOpenEditProfileDialog(false);
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      if (!closedByBackRef.current) {
        window.history.back();
      }
    };
  }, [openEditProfileDialog]);

  const [personLoading, setPersonLoading] = useState(false);
  const [personNotFound, setPersonNotFound] = useState(false);

  // Form State
  const [editProfileData, setEditProfileData] = useState({
    name: "",
    phone: "",
    email: "",
    dob: "",
    gender: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | undefined>();
  /** Oldest ancestor → … → this person, for the generations path. */
  const [lineage, setLineage] = useState<LineageStep[]>([]);
  /** People in this person's tree, for the family tile. */
  const [treePeopleCount, setTreePeopleCount] = useState<number | null>(null);
  const [profilePhotoUploading, setProfilePhotoUploading] = useState(false);
  const [linkedPersonDetails, setLinkedPersonDetails] = useState<any | null>(
    null,
  );
  const [requestLocationId, setRequestLocationId] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [myLocationRequests, setMyLocationRequests] = useState<any[]>([]);
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const hasAssignedLocation = (userProfile?.locations || []).length > 0;
  const casteMap = new Map(castes.map((c: any) => [c.id, c.name]));
  const subCasteMap = new Map(subCastes.map((s: any) => [s.id, s.name]));
  const linkedTreeCaste =
    casteMap.get(linkedPersonDetails?.tree?.caste) ||
    linkedPersonDetails?.tree?.caste;
  const linkedTreeSubCaste =
    subCasteMap.get(linkedPersonDetails?.tree?.subCaste) ||
    linkedPersonDetails?.tree?.subCaste;

  const isPublicPersonView = Boolean(routePersonId);
  const effectivePersonId = routePersonId || userProfile?.peopleId || null;
  const canManagePerson = Boolean(
    currentUser &&
      effectivePersonId &&
      userProfile?.peopleId === effectivePersonId,
  );
  const isOwnAccountView = !isPublicPersonView;
  const displayPersonName =
    linkedPersonDetails?.name ||
    userProfile?.displayName ||
    userProfile?.name ||
    "Profile";

  /**
   * The wishes wall used to live here: a per-occasion thread with its own
   * composer, keyed on (person, event type, year). It is now a page of its own
   * at /celebration/:id, which does the same job with the lineage context
   * beside it, the poster's relation worked out, replies, reactions and a
   * shareable link. Two implementations of one feature is one too many, so this
   * one is gone; `CelebrationHistoryCard` below links to every celebration this
   * person has had.
   */

  const refreshPersonDetails = useCallback(async (personId: string) => {
    const person = await ApiService.getPersonById(personId);
    if (!person) {
      return null;
    }

    let treeDetails = null;
    if ((person as any).treeId) {
      treeDetails = await ApiService.getTreeWithDetails((person as any).treeId);
    }

    return { ...person, tree: treeDetails };
  }, []);

  const refreshBusinesses = useCallback(async (personId: string) => {
    const updatedBiz = await ApiService.getBusinessesByPerson(personId);
    setBusinesses(updatedBiz || []);
  }, []);

  const refreshProfessions = useCallback(async (personId: string) => {
    try {
      setProfessionProfile(
        readableProfessionProfile(await ApiService.getProfessionProfile(personId)),
      );
    } catch {
      setProfessionProfile(null);
    }
  }, []);

  useEffect(() => {
    setEditProfileData({
      name: userProfile?.displayName || userProfile?.name || "",
      phone: userProfile?.phone || "",
      email: userProfile?.email || "",
      // Date input needs YYYY-MM-DD; the stored value may be an ISO timestamp.
      dob: linkedPersonDetails?.dob
        ? String(linkedPersonDetails.dob).split("T")[0]
        : "",
      gender: linkedPersonDetails?.gender || "",
    });
  }, [userProfile, linkedPersonDetails]);

  useEffect(() => {
    const fetchDetails = async () => {
      if (!effectivePersonId) {
        setLinkedPersonDetails(null);
        setBusinesses([]);
        setPersonNotFound(false);
        setProfilePhotoUrl(undefined);
        return;
      }

      setPersonLoading(true);
      setPersonNotFound(false);
      setError("");

      try {
        const personWithTree = await refreshPersonDetails(effectivePersonId);
        if (!personWithTree) {
          setLinkedPersonDetails(null);
            setBusinesses([]);
          setPersonNotFound(true);
          return;
        }

        setLinkedPersonDetails(personWithTree);
        setProfilePhotoUrl((personWithTree as any)?.photoUrl || undefined);

        const [biz, customFields, careerProfile] = await Promise.all([
          // Fetched so we know whether the person has any to reveal; the actual
          // details stay hidden behind the login prompt for guests.
          ApiService.getBusinessesByPerson(effectivePersonId),
          ApiService.getPersonCustomFields(effectivePersonId).catch(() => ({})),
          ApiService.getProfessionProfile(effectivePersonId).catch(() => null),
        ]);
        setBusinesses(biz || []);
        setProfessionProfile(readableProfessionProfile(careerProfile));
        setPersonCustomFields(customFields || {});
      } catch (err) {
        console.error("Error fetching details:", err);
        setError("Failed to load profile details.");
      } finally {
        setPersonLoading(false);
      }
    };

    void fetchDetails();
  }, [effectivePersonId, canManagePerson, refreshPersonDetails, currentUser]);

  // Load any pending self-link request so an unlinked user sees its status
  // instead of being able to send a duplicate.
  useEffect(() => {
    if (!currentUser || userProfile?.peopleId) {
      setPendingLinkRequest(null);
      return;
    }
    let cancelled = false;
    ApiService.getMyLinkRequests("user_to_tree_node")
      .then((requests) => {
        if (cancelled) return;
        const pending = (requests || []).find((r) => r.status === "pending");
        setPendingLinkRequest(pending || null);
      })
      .catch(() => {
        if (!cancelled) setPendingLinkRequest(null);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser, userProfile?.peopleId]);

  const loadMyLocationRequests = useCallback(async () => {
    try {
      const userId = userProfile?.id;
      if (!userId) {
        setMyLocationRequests([]);
        return;
      }
      const data = await dispatch(
        fetchMyLocationAccessRequests(userId),
      ).unwrap();
      setMyLocationRequests(data || []);
    } catch (err) {
      console.error("Error loading location requests:", err);
      setMyLocationRequests([]);
    }
  }, [dispatch, userProfile?.id]);

  useEffect(() => {
    if (currentUser && userProfile?.role === "admin") {
      loadMyLocationRequests();
    }
  }, [currentUser, userProfile?.role, loadMyLocationRequests]);

  const handleUpdateProfile = async () => {
    setSavingProfile(true);
    setError("");
    try {
      if (updateUserProfile) {
        await updateUserProfile(
          editProfileData.name,
          userProfile?.phone || "",
          editProfileData.email,
        );
      }

      // Date of birth and gender live on the linked person record — update them
      // too when the user manages this profile.
      if (canManagePerson && effectivePersonId) {
        await ApiService.updatePerson(effectivePersonId, {
          dob: editProfileData.dob || undefined,
          gender: (editProfileData.gender || undefined) as any,
        });
        const refreshed = await refreshPersonDetails(effectivePersonId);
        if (refreshed) setLinkedPersonDetails(refreshed);
      }

      setOpenEditProfileDialog(false);
      setSuccess("Profile updated successfully.");
    } catch (err: any) {
      console.error("Error updating profile:", err);
      setError(err?.message || "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleProfilePhotoUpload = async (blob: Blob) => {
    if (!userProfile?.peopleId) {
      setError("Link your profile to a family tree person before adding a photo.");
      return;
    }

    setProfilePhotoUploading(true);
    setError("");
    try {
      const url = await ApiService.uploadPersonPhoto(userProfile.peopleId, blob);
      setProfilePhotoUrl(url);
      setLinkedPersonDetails((prev: any) =>
        prev ? { ...prev, photoUrl: url } : prev,
      );
      setSuccess("Profile image updated successfully.");
    } catch (err: any) {
      setError(err?.message || "Failed to update profile image.");
    } finally {
      setProfilePhotoUploading(false);
    }
  };

  const handleProfilePhotoRemove = async () => {
    if (!userProfile?.peopleId) {
      return;
    }

    setProfilePhotoUploading(true);
    setError("");
    try {
      await ApiService.removePersonPhoto(userProfile.peopleId);
      setProfilePhotoUrl(undefined);
      setLinkedPersonDetails((prev: any) =>
        prev ? { ...prev, photoUrl: null } : prev,
      );
      setSuccess("Profile image removed successfully.");
    } catch (err: any) {
      setError(err?.message || "Failed to remove profile image.");
    } finally {
      setProfilePhotoUploading(false);
    }
  };

  const handleOpenBusinessDialog = (business?: any) => {
    setEditingBusiness(business || null);
    setOpenBusinessDialog(true);
  };

  const handleCloseBusinessDialog = () => {
    setOpenBusinessDialog(false);
    setEditingBusiness(null);
  };

  const handleDeleteBusiness = (business: any) => {
    if (!effectivePersonId || !canManagePerson) return;
    setBusinessToDelete(business);
  };

  const handleConfirmDeleteBusiness = async () => {
    if (!effectivePersonId || !canManagePerson || !businessToDelete) return;

    setDeletingBusiness(true);
    try {
      await ApiService.deleteBusiness(businessToDelete.id);
      await refreshBusinesses(effectivePersonId);
      setSuccess("Business deleted successfully.");
      setBusinessToDelete(null);
    } catch (err: any) {
      console.error("Error deleting business:", err);
      setError(err?.message || "Failed to delete business.");
    } finally {
      setDeletingBusiness(false);
    }
  };

  // Send a self-link request (pending owner approval) instead of linking
  // directly — mirrors the "This is me" flow on the family-tree node details.
  // Surface the probable matches as soon as the panel opens, so the common case
  // is one tap rather than "type your own name into an empty box".
  useEffect(() => {
    if (!isLinking) return;
    let active = true;
    ApiService.getMyTrees()
      .then((trees) => active && setHasAnyTree(trees.length > 0))
      .catch(() => active && setHasAnyTree(true));
    return () => {
      active = false;
    };
  }, [isLinking]);

  // The name search re-asks the same endpoint as the suggestions, so it stays
  // inside the trees this user can open — it used to search every tree in a
  // chosen village. Debounced so typing doesn't fire a request per key.
  const linkSearchQuery = showManualSearch ? searchValue.trim() : "";
  useEffect(() => {
    if (!isLinking) return;

    let active = true;
    setLinkCandidatesLoading(true);
    const timer = window.setTimeout(() => {
    ApiService.getProfileLinkCandidates(linkSearchQuery ? { query: linkSearchQuery } : {})
      .then((rows) => {
        // The search API returns personId/personName; the rest of this page (and
        // handleLink) expects the id/name shape PersonSearchField produces.
        if (active)
          setLinkCandidates(
            (rows || []).map((row: any) => ({
              id: row.personId,
              name: row.personName,
              nameHindi: row.personNameHindi,
              gender: row.gender,
              photoUrl: row.photoUrl,
              treeId: row.treeId,
              treeName: row.treeName,
              locationName: row.locationName,
              casteName: row.casteName,
              subCasteName: row.subCasteName,
              hierarchy: row.parentHierarchy || [],
              parentHierarchy: row.parentHierarchy || [],
            })),
          );
      })
      .catch(() => {
        if (active) setLinkCandidates([]);
      })
      .finally(() => {
        if (active) setLinkCandidatesLoading(false);
      });
    }, linkSearchQuery ? 350 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isLinking, linkSearchQuery]);

  // After the "Is this you?" dialog: linked on the spot (they could already
  // edit this person) or sent to the tree's editors.
  const handleLinkDone = (created: LinkRequest & { autoLinked?: boolean }) => {
    setError("");
    setLinkConfirmOpen(false);
    setIsLinking(false);
    setSelectedPerson(null);
    setSearchValue("");
    if (created.autoLinked) {
      setSuccess(
        `You're now linked as ${created.targetPersonName || "this profile"}. If that's not you, unlink it below.`,
      );
      return;
    }
    setPendingLinkRequest(created);
    offerNotifications("We'll let you know as soon as your link request is reviewed.");
    setSuccess("Link request sent. It's pending approval.");
  };

  const handleUnlink = async () => {
    if (!userProfile?.peopleId) return;
    setUnlinking(true);
    setError("");
    try {
      const result = await ApiService.unlinkAccount(userProfile.peopleId);
      await refreshUserProfile().catch(() => undefined);
      setUnlinkConfirmOpen(false);
      setSuccess(
        result.removedBranchAccess
          ? "Unlinked. The edit access that came with this link was removed too."
          : "Unlinked. You can link the right profile now.",
      );
    } catch (e: any) {
      setError(e?.message || "Couldn't unlink. Please try again.");
    } finally {
      setUnlinking(false);
    }
  };

  const lineagePersonId = linkedPersonDetails?.id || null;
  const lineageTreeId = linkedPersonDetails?.tree?.id || null;
  useEffect(() => {
    // Signed-in only: the lineage is names from a private tree.
    if (!currentUser || !lineagePersonId) {
      setLineage([]);
      return;
    }
    let cancelled = false;
    ApiService.getPersonLineage(lineagePersonId)
      .then((rows) => {
        if (!cancelled) setLineage(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (!cancelled) setLineage([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser, lineagePersonId]);

  useEffect(() => {
    if (!lineageTreeId) {
      setTreePeopleCount(null);
      return;
    }
    let cancelled = false;
    ApiService.getTreeSummary(lineageTreeId)
      .then((summary) => {
        if (!cancelled) setTreePeopleCount(Number(summary?.peopleCount) || null);
      })
      .catch(() => {
        if (!cancelled) setTreePeopleCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [lineageTreeId]);

  const handleOpenLinkedProfileInTree = useCallback(() => {
    const personId = effectivePersonId;
    const treeId =
      linkedPersonDetails?.treeId || linkedPersonDetails?.tree?.id || "";
    if (!personId || !treeId) return;
    const params = new URLSearchParams();
    params.set("tree", treeId);
    params.set("personId", personId);
    navigate(`/families?${params.toString()}`);
  }, [navigate, effectivePersonId, linkedPersonDetails]);

  const handleSubmitLocationRequest = async () => {
    if (!requestLocationId) return;
    setRequestSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const userId = userProfile?.id;
      if (!userId) {
        throw new Error("User profile not loaded");
      }
      const data = await dispatch(
        submitLocationAccessRequest({
          userId,
          locationId: requestLocationId,
          requestMessage: requestMessage || null,
        }),
      ).unwrap();
      if (data && !data.success) throw new Error(data.error);

      setSuccess("Location access request submitted successfully.");
      setRequestLocationId("");
      setRequestMessage("");
      await loadMyLocationRequests();
    } catch (err: any) {
      setError(err.message || "Failed to submit request");
    } finally {
      setRequestSubmitting(false);
    }
  };

  const pageTitle = useMemo(() => {
    if (isPublicPersonView) {
      return displayPersonName;
    }
    return "My Profile";
  }, [displayPersonName, isPublicPersonView]);

  if (isOwnAccountView && !currentUser) {
    return (
      <Container maxWidth="md" sx={{ mt: 4 }}>
        <Alert severity="info" sx={{ mb: 2 }}>
          Please log in to view and manage your account profile.
        </Alert>
        <Button variant="contained" onClick={() => navigate("/login")}>
          Log in
        </Button>
      </Container>
    );
  }

  if (personNotFound) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Alert severity="error">Profile not found.</Alert>
        <Button sx={{ mt: 2 }} onClick={() => navigate(-1)}>
          Go back
        </Button>
      </Container>
    );
  }

  const isOwnSignedIn = Boolean(isOwnAccountView && currentUser);
  const roleLabel =
    userProfile?.role === "superadmin" ? "Super admin" : userProfile?.role === "admin" ? "Admin" : "Member";
  const displayName = linkedPersonDetails?.name || userProfile?.displayName || "Your profile";
  const nameHindi = linkedPersonDetails?.nameHindi || null;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 }, px: { xs: 2, md: 4 } }}>
      <Stack
        direction={{ xs: "column", md: "row" }}
        alignItems={{ xs: "flex-start", md: "flex-end" }}
        justifyContent="space-between"
        spacing={2}
        sx={{ mb: { xs: 3, md: 4 } }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{ fontSize: 11.5, letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 600, color: brand.slateMuted }}
          >
            {isPublicPersonView ? "Family profile" : "Your account"}
          </Typography>
          <Typography
            component="h1"
            sx={{ mt: 0.5, fontWeight: 800, fontSize: { xs: 28, md: 40 }, lineHeight: 1.15, letterSpacing: "-0.02em", color: brand.ink }}
          >
            {pageTitle}
          </Typography>
          <Typography sx={{ mt: 0.75, fontSize: { xs: 14, md: 16 }, color: brand.slateMuted, maxWidth: 640 }}>
            {isPublicPersonView
              ? "What the family tree records about this person."
              : "Your details, your place in the family tree, and how relatives can reach you."}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
          {isPublicPersonView && (
            <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(-1)} sx={{ textTransform: "none", fontWeight: 600 }}>
              Back
            </Button>
          )}
          {isOwnSignedIn && (
            <Button
              variant="outlined"
              startIcon={<EditIcon />}
              onClick={() => setOpenEditProfileDialog(true)}
              sx={{ textTransform: "none", fontWeight: 700, bgcolor: brand.surface, borderColor: brand.border, color: brand.ink }}
            >
              Edit profile
            </Button>
          )}
          {effectivePersonId && linkedPersonDetails?.tree && (
            <Button
              variant="contained"
              startIcon={<AccountTreeOutlinedIcon />}
              onClick={handleOpenLinkedProfileInTree}
              sx={{ textTransform: "none", fontWeight: 700, boxShadow: "none" }}
            >
              Open in tree
            </Button>
          )}
        </Stack>
      </Stack>

      {(error || success) && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {success && <Alert severity="success">{success}</Alert>}
        </Stack>
      )}

      {personLoading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
          <CircularProgress />
        </Box>
      )}

      {!personLoading && (
      <Grid container spacing={3}>
        {/* Identity — your own account only. */}
        {isOwnSignedIn && (
        <Grid size={{ xs: 12, md: 5 }}>
          <ProfileCard>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2.5} alignItems={{ xs: "center", sm: "flex-start" }}>
              <Box sx={{ position: "relative", flexShrink: 0 }}>
                <Avatar
                  variant="rounded"
                  src={profilePhotoUrl || linkedPersonDetails?.photoUrl || undefined}
                  sx={{
                    width: 96,
                    height: 96,
                    borderRadius: 4,
                    fontSize: 44,
                    fontWeight: 800,
                    background: `linear-gradient(135deg, ${brand.primary} 0%, ${brand.primaryDark} 100%)`,
                    boxShadow: "0 10px 24px -8px rgba(13,110,253,0.45)",
                  }}
                >
                  {displayName.charAt(0).toUpperCase()}
                </Avatar>
                <Tooltip title="Change photo or details">
                  <IconButton
                    size="small"
                    onClick={() => setOpenEditProfileDialog(true)}
                    aria-label="Change photo"
                    sx={{
                      position: "absolute",
                      right: -6,
                      bottom: -6,
                      width: 32,
                      height: 32,
                      bgcolor: brand.surface,
                      color: brand.primary,
                      boxShadow: "0 2px 6px rgba(15,23,42,0.15)",
                      "&:hover": { bgcolor: brand.canvas },
                    }}
                  >
                    <PhotoCameraOutlinedIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
              </Box>
              <Box sx={{ minWidth: 0, textAlign: { xs: "center", sm: "left" } }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap justifyContent={{ xs: "center", sm: "flex-start" }}>
                  <Typography sx={{ fontWeight: 700, fontSize: 24, color: brand.ink, lineHeight: 1.2 }}>{displayName}</Typography>
                  {nameHindi && (
                    <Box component="span" sx={{ px: 1, py: 0.25, borderRadius: 1, bgcolor: brand.primarySoft, color: brand.primary, fontSize: 12.5, fontWeight: 600 }}>
                      {nameHindi}
                    </Box>
                  )}
                </Stack>
                <Stack direction="row" spacing={1} sx={{ mt: 1.25 }} justifyContent={{ xs: "center", sm: "flex-start" }} flexWrap="wrap" useFlexGap>
                  <Chip size="small" icon={<AdminPanelSettingsIcon />} label={roleLabel} sx={{ bgcolor: brand.primarySoft, color: brand.primaryDark, fontWeight: 600, "& .MuiChip-icon": { color: brand.primary } }} />
                  <Chip
                    size="small"
                    icon={<VerifiedUserIcon />}
                    label={userProfile?.isVerified ? "Verified" : "Pending verification"}
                    sx={{
                      bgcolor: userProfile?.isVerified ? brand.accentSoft : brand.canvas,
                      color: userProfile?.isVerified ? brand.accentDark : brand.slateMuted,
                      fontWeight: 600,
                      "& .MuiChip-icon": { color: userProfile?.isVerified ? brand.accent : brand.slateMuted },
                    }}
                  />
                </Stack>
              </Box>
            </Stack>

            <Stack spacing={1.25} sx={{ mt: 3 }}>
              <InfoTile icon={<EmailIcon />} label="Email" value={userProfile?.email || currentUser?.email || "Not added"} muted={!(userProfile?.email || currentUser?.email)} />
              <InfoTile icon={<PhoneIcon />} label="Mobile number" value={userProfile?.phone || "Not added"} muted={!userProfile?.phone} />
              {canManagePerson && (
                <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.25 }}>
                  <InfoTile
                    icon={<CakeOutlinedIcon />}
                    label="Date of birth"
                    value={linkedPersonDetails?.dob ? formatDisplayDate(linkedPersonDetails.dob) : "Not set"}
                    muted={!linkedPersonDetails?.dob}
                  />
                  <InfoTile
                    icon={<WcOutlinedIcon />}
                    label="Gender"
                    value={<Box component="span" sx={{ textTransform: "capitalize" }}>{linkedPersonDetails?.gender || "Not set"}</Box>}
                    muted={!linkedPersonDetails?.gender}
                  />
                </Box>
              )}
            </Stack>
          </ProfileCard>
        </Grid>
        )}

        {/* Your place in the family. */}
        {effectivePersonId && linkedPersonDetails && (
          <Grid size={{ xs: 12, md: isOwnSignedIn ? 7 : 12 }}>
            <ProfileCard>
              {!isOwnSignedIn && (
                <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2.5 }}>
                  <Avatar
                    src={profilePhotoUrl || linkedPersonDetails?.photoUrl || undefined}
                    sx={{ width: 64, height: 64, bgcolor: brand.primary, fontSize: 26, fontWeight: 700 }}
                  >
                    {(linkedPersonDetails?.name || "?").charAt(0).toUpperCase()}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 22, color: brand.ink }}>{linkedPersonDetails.name}</Typography>
                    {linkedPersonDetails.nameHindi && (
                      <Typography sx={{ fontSize: 14, color: brand.slateMuted }}>{linkedPersonDetails.nameHindi}</Typography>
                    )}
                    <Stack direction="row" spacing={1} sx={{ mt: 0.75 }} flexWrap="wrap" useFlexGap>
                      {(linkedPersonDetails.gender || canManagePerson) && (
                        <Chip size="small" label={linkedPersonDetails.gender || "Gender not set"} sx={{ textTransform: "capitalize" }} />
                      )}
                      {(linkedPersonDetails.dob || canManagePerson) && (
                        <Chip size="small" icon={<CakeOutlinedIcon />} label={linkedPersonDetails.dob ? formatDisplayDate(linkedPersonDetails.dob) : "Birth date not set"} />
                      )}
                    </Stack>
                  </Box>
                </Stack>
              )}
              <CardHeading
                icon={<SchemaOutlinedIcon />}
                title={isOwnSignedIn ? "Your place in the family" : "Place in the family"}
                subtitle={
                  linkedPersonDetails.tree
                    ? `Recorded in the ${linkedPersonDetails.tree.name || "family"} tree${linkedPersonDetails.tree.location?.name ? `, ${linkedPersonDetails.tree.location.name}` : ""}.`
                    : undefined
                }
              />
              {linkedPersonDetails.tree && (
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5 }}>
                  <FeatureTile
                    eyebrow="Family tree"
                    title={linkedPersonDetails.tree.name || "Family tree"}
                    caption={treePeopleCount ? `${treePeopleCount.toLocaleString("en-IN")} people recorded` : undefined}
                    icon={<AccountTreeOutlinedIcon />}
                    footer={
                      <Link component="button" type="button" underline="hover" onClick={handleOpenLinkedProfileInTree} sx={{ fontWeight: 600, fontSize: 12.5, display: "inline-flex", alignItems: "center" }}>
                        Open tree <ChevronRightIcon sx={{ fontSize: 16 }} />
                      </Link>
                    }
                  />
                  <FeatureTile
                    eyebrow="Village"
                    title={linkedPersonDetails.tree.location?.name || "Not set"}
                    accent="green"
                    icon={<LocationOnOutlinedIcon />}
                    footer={
                      <Link component={RouterLink} to="/locations" underline="hover" sx={{ fontWeight: 600, fontSize: 12.5, color: brand.accentDark, display: "inline-flex", alignItems: "center" }}>
                        Browse villages <ChevronRightIcon sx={{ fontSize: 16 }} />
                      </Link>
                    }
                  />
                  <InfoTile icon={<GroupsOutlinedIcon />} label="Community / caste" value={linkedTreeCaste || "Not set"} muted={!linkedTreeCaste} />
                  <InfoTile icon={<HubOutlinedIcon />} label="Gotra / sub-caste" value={linkedTreeSubCaste || "Not set"} muted={!linkedTreeSubCaste} />
                </Box>
              )}
              <LineagePath steps={lineage} selfLabel={isOwnSignedIn ? "You" : "Here"} />
              {/* Picking the wrong person must be fixable without anyone's help. */}
              {isOwnSignedIn && !routePersonId && userProfile?.peopleId && (
                <Typography variant="body2" sx={{ mt: 2, color: brand.slateMuted }}>
                  Not you?{" "}
                  <Link
                    component="button"
                    type="button"
                    underline="hover"
                    onClick={() => setUnlinkConfirmOpen(true)}
                    sx={{ fontWeight: 600, verticalAlign: "baseline" }}
                  >
                    Unlink this profile
                  </Link>
                </Typography>
              )}
            </ProfileCard>
          </Grid>
        )}

        {/* Marriage biodata: only for the signed-in user's own linked profile. */}
        {canManagePerson && effectivePersonId && linkedPersonDetails && linkedPersonDetails.isAlive !== false && !isMinor(linkedPersonDetails.dob) && (
          <Grid size={{ xs: 12, md: 5 }}>
            <ProfileCard>
              <CardHeading
                icon={<DescriptionOutlinedIcon />}
                title="Marriage biodata"
                subtitle="Built from your tree. Pick a template, then download a PDF or share on WhatsApp."
              />
              <Button
                component={RouterLink}
                to={`/biodata/${effectivePersonId}`}
                variant="contained"
                endIcon={<ChevronRightIcon />}
                sx={{ textTransform: "none", fontWeight: 700, borderRadius: 3 }}
              >
                Create biodata
              </Button>
            </ProfileCard>
          </Grid>
        )}

        {/* Tree Linking Section — logged-in user not yet linked to a person. */}
        {isOwnAccountView && currentUser && !userProfile?.peopleId && (
        <Grid size={{ xs: 12, md: 8 }} ref={linkSectionRef}>
          <Paper elevation={2} sx={{ p: { xs: 2, sm: 3 }, height: "100%", minWidth: 0 }}>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 2,
              }}
            >
              <Typography variant="h6">Family Tree Connection</Typography>
            </Box>

            <Divider sx={{ mb: 3 }} />

            {pendingLinkRequest ? (
              <Box>
                <Alert severity="info" sx={{ mb: 2 }}>
                  Your request to link with{" "}
                  <strong>
                    {pendingLinkRequest.targetPersonName || "a family member"}
                  </strong>{" "}
                  is pending the tree owner's approval.
                </Alert>
                <Typography variant="body2" color="text.secondary">
                  You'll be able to manage your profile once the owner approves
                  the request.
                </Typography>
              </Box>
            ) : (
              <Box>
                {!isLinking ? (
                  <Box sx={{ textAlign: "center", py: 4 }}>
                    <Typography variant="body1" paragraph>
                      You haven't linked your account to a family tree profile
                      yet.
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      paragraph
                    >
                      Find yourself in the tree and send a link request — the
                      tree owner approves it, then you can manage your own
                      profile.
                    </Typography>
                    <Button
                      variant="contained"
                      startIcon={<LinkIcon />}
                      onClick={() => setIsLinking(true)}
                      sx={{ mt: 2 }}
                    >
                      Link My Profile
                    </Button>
                  </Box>
                ) : (
                  hasAnyTree === false ? (
                  <Box sx={{ textAlign: "center", py: 3 }}>
                    <Typography sx={{ fontWeight: 700, mb: 1 }}>
                      You're not part of any family tree yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      Find your family's tree first and ask to join it. Once you're in,
                      you can link yourself here.
                    </Typography>
                    <Button variant="contained" onClick={() => navigate("/onboarding")}>
                      Find your family's tree
                    </Button>
                  </Box>
                  ) : (
                  <Box>
                    <Typography variant="subtitle1" gutterBottom>
                      Find your profile in your family trees
                    </Typography>

                    {/* The likely matches, drawn from the trees this user can
                        see. Most people find themselves here and never touch the
                        search below. */}
                    {linkCandidatesLoading && (
                      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 2 }}>
                        <CircularProgress size={18} />
                        <Typography variant="body2" color="text.secondary">
                          Looking for you in your family trees...
                        </Typography>
                      </Stack>
                    )}

                    {!linkCandidatesLoading && linkCandidates.length > 0 && (
                      <Box sx={{ mb: 3 }}>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                          Is this you?
                        </Typography>
                        <Stack spacing={1}>
                          {linkCandidates.map((candidate: any) => {
                            const isChosen = selectedPerson?.id === candidate.id;
                            const parents = (candidate.parentHierarchy || [])
                              .map((p: any) => p?.name)
                              .filter(Boolean)
                              .join(" › ");
                            return (
                              <Paper
                                key={candidate.id}
                                variant="outlined"
                                onClick={() => {
                                  setSelectedPerson(candidate);
                                  setSearchValue(candidate.name || "");
                                }}
                                sx={{
                                  p: 1.5,
                                  display: "flex",
                                  alignItems: "flex-start",
                                  gap: 1.5,
                                  minWidth: 0,
                                  cursor: "pointer",
                                  borderColor: isChosen ? "primary.main" : "divider",
                                  borderWidth: isChosen ? 2 : 1,
                                  bgcolor: isChosen ? "action.selected" : "background.paper",
                                  "&:hover": { borderColor: "primary.main" },
                                }}
                              >
                                <Avatar src={candidate.photoUrl || undefined}>
                                  {(candidate.name || "?").charAt(0).toUpperCase()}
                                </Avatar>
                                {/* Everything wraps: on a phone one-line rows cut off
                                    the parents, which are what tell two people with
                                    the same name apart. */}
                                <Box sx={{ minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>
                                  <Typography sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                                    {candidate.name}
                                    {candidate.nameHindi ? ` (${candidate.nameHindi})` : ""}
                                  </Typography>
                                  {parents && (
                                    <Typography variant="body2" sx={{ color: "primary.main", mt: 0.25 }}>
                                      {parents}
                                    </Typography>
                                  )}
                                  {(candidate.treeName || candidate.locationName) && (
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                                      {[candidate.treeName, candidate.locationName]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    </Typography>
                                  )}
                                </Box>
                                {isChosen && <CheckCircleIcon color="primary" />}
                              </Paper>
                            );
                          })}
                        </Stack>
                      </Box>
                    )}

                    {!linkCandidatesLoading && linkCandidates.length === 0 && (
                      <Alert severity="info" sx={{ mb: 2 }}>
                        We couldn't find anyone matching your name in your family
                        trees. Search by name below, or ask a tree member to invite
                        you.
                      </Alert>
                    )}

                    {!showManualSearch && (
                      <Button
                        size="small"
                        onClick={() => setShowManualSearch(true)}
                        sx={{ mb: 2 }}
                      >
                        {linkCandidates.length > 0
                          ? "None of these — search more"
                          : "Search by name"}
                      </Button>
                    )}

                    {showManualSearch && (
                      <TextField
                        fullWidth
                        autoFocus
                        label="Search your name"
                        placeholder="Start typing your name"
                        helperText="Searches the family trees you're part of."
                        value={searchValue}
                        onChange={(e) => {
                          setSearchValue(e.target.value);
                          setSelectedPerson(null);
                        }}
                        sx={{ mb: 2 }}
                      />
                    )}

                    {selectedPerson && (
                      <Alert severity="info" sx={{ mt: 2, mb: 2 }}>
                        Selected: <strong>{selectedPerson.name}</strong>
                        {selectedPerson.locationName &&
                          ` from ${selectedPerson.locationName}`}
                      </Alert>
                    )}

                    {error && (
                      <Alert severity="error" sx={{ mt: 2, mb: 2 }}>
                        {error}
                      </Alert>
                    )}

                    {success && (
                      <Alert severity="success" sx={{ mt: 2, mb: 2 }}>
                        {success}
                      </Alert>
                    )}

                    <Box
                      sx={{
                        display: "flex",
                        gap: 2,
                        mt: 3,
                        justifyContent: "flex-end",
                      }}
                    >
                      <Button onClick={() => setIsLinking(false)}>
                        Cancel
                      </Button>
                      <Button
                        variant="contained"
                        onClick={() => setLinkConfirmOpen(true)}
                        disabled={!selectedPerson}
                        startIcon={<LinkIcon />}
                      >
                        Continue
                      </Button>
                    </Box>
                  </Box>
                  )
                )}
              </Box>
            )}
          </Paper>
        </Grid>
        )}

        {/* Business & Professional Details Section — hidden for guests when the
            person has neither a business nor a profession to reveal. */}
        {effectivePersonId &&
          (currentUser || businesses.length > 0 || Boolean(professionProfile)) && (
          <Grid size={{ xs: 12 }} sx={{ mt: { xs: 1, md: 2 } }}>
            <SectionHeading
              title="Work & business"
              subtitle={isOwnSignedIn ? "Your career and family trade, for relatives looking for help close to home." : undefined}
            />
            <Box>

              {!currentUser ? (
                <Box sx={{ textAlign: "center", py: 2 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    Log in to see this person's businesses and professions.
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() =>
                      openLoginModal(() => {
                        if (effectivePersonId) {
                          void refreshProfessions(effectivePersonId);
                          void refreshBusinesses(effectivePersonId);
                        }
                      })
                    }
                  >
                    Log in
                  </Button>
                </Box>
              ) : (
              <Grid container spacing={3}>
                {/* Profession Column — one career profile per person, so the
                    header control edits the existing one rather than adding
                    another. Legacy profession tags still show underneath until
                    they are migrated into a profile. */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <ProfileCard>
                  <CardHeading
                    icon={<WorkOutlineOutlinedIcon />}
                    title="Profession"
                    action={
                      professionProfile && canEditProfessionProfile(effectivePersonId) ? (
                        <Tooltip title="Edit profession">
                          <IconButton size="small" aria-label="Edit profession" onClick={() => setOpenProfessionDialog(true)} sx={{ color: brand.slateMuted }}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : undefined
                    }
                  />

                  {professionProfile ? (
                    <Box sx={{ p: 2.5, borderRadius: 3, bgcolor: brand.canvas }}>
                      <Typography sx={{ fontWeight: 700, fontSize: 18, color: brand.ink }}>
                        {professionProfile.title}
                      </Typography>
                      {(professionProfile.organization || professionProfile.sector) && (
                        <Typography variant="body2" color="text.secondary">
                          {[professionProfile.organization, professionProfile.sector]
                            .filter(Boolean)
                            .join(" • ")}
                        </Typography>
                      )}
                      {Number(professionProfile.totalExperienceYears) > 0 && (
                        <Typography variant="body2" color="text.secondary">
                          {Number(professionProfile.totalExperienceYears)} years' experience
                        </Typography>
                      )}
                      <Button
                        component={RouterLink}
                        to={`/profession/${effectivePersonId}`}
                        size="small"
                        endIcon={<ChevronRightIcon />}
                        sx={{ mt: 1.5, px: 0, fontWeight: 700, textTransform: "none" }}
                      >
                        View career profile
                      </Button>
                    </Box>
                  ) : (
                    <Stack alignItems="center" spacing={1} sx={{ py: 3, px: 2, borderRadius: 3, bgcolor: brand.canvas, textAlign: "center" }}>
                      <WorkOutlineOutlinedIcon sx={{ color: brand.slateMuted }} />
                      <Typography sx={{ fontWeight: 700, color: brand.ink }}>No profession added yet</Typography>
                      {canEditProfessionProfile(effectivePersonId) && (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<AddIcon />}
                          onClick={() => setOpenProfessionDialog(true)}
                          sx={{ mt: 0.5, textTransform: "none", fontWeight: 700, bgcolor: brand.surface }}
                        >
                          Add profession
                        </Button>
                      )}
                    </Stack>
                  )}
                  </ProfileCard>
                </Grid>

                {/* Businesses Column */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <ProfileCard>
                  {/* One business per person: once there is one, each card
                      carries its own Edit instead of an Add. */}
                  <CardHeading icon={<StorefrontOutlinedIcon />} title={businesses.length > 1 ? "Family businesses" : "Family business"} />

                  {businesses.length === 0 ? (
                    <Stack alignItems="center" spacing={1} sx={{ py: 3, px: 2, borderRadius: 3, bgcolor: brand.canvas, textAlign: "center" }}>
                      <StorefrontOutlinedIcon sx={{ color: brand.slateMuted }} />
                      <Typography sx={{ fontWeight: 700, color: brand.ink }}>No family business added yet</Typography>
                      <Typography sx={{ fontSize: 13.5, color: brand.slateMuted, maxWidth: 360 }}>
                        A shop, firm or service the family runs — relatives can then find it by trade and distance.
                      </Typography>
                      {canManagePerson && (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<AddIcon />}
                          onClick={() => handleOpenBusinessDialog()}
                          sx={{ mt: 0.5, textTransform: "none", fontWeight: 700, bgcolor: brand.surface }}
                        >
                          Add business
                        </Button>
                      )}
                    </Stack>
                  ) : (
                    <Stack spacing={1.5}>
                      {businesses.map((biz: any) => (
                        <Card key={biz.id} elevation={0} sx={{ borderRadius: 3, bgcolor: brand.canvas }}>
                          <CardContent sx={{ pb: "16px !important" }}>
                            <Box
                              sx={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 1,
                                mb: 1,
                              }}
                            >
                              <Typography variant="subtitle1" fontWeight={800}>
                                {biz.name}
                              </Typography>
                              {canManagePerson && (
                                <Stack direction="row" spacing={0.5}>
                                  <IconButton
                                    size="small"
                                    onClick={() => handleOpenBusinessDialog(biz)}
                                  >
                                    <EditIcon fontSize="small" />
                                  </IconButton>
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => handleDeleteBusiness(biz)}
                                  >
                                    <DeleteIcon fontSize="small" />
                                  </IconButton>
                                </Stack>
                              )}
                            </Box>

                            {formatBusinessCategory(biz.category) && (
                              <Chip
                                size="small"
                                icon={<CategoryOutlinedIcon />}
                                label={formatBusinessCategory(biz.category) || ""}
                                sx={{ mb: 1 }}
                              />
                            )}

                            <Stack spacing={1}>
                              <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                                <NotesOutlinedIcon
                                  fontSize="small"
                                  color="action"
                                  sx={{ mt: 0.25 }}
                                />
                                <Typography variant="body2" color="text.secondary" component="div">
                                  <RichText
                                    value={biz.description}
                                    fallback="No description provided."
                                  />
                                </Typography>
                              </Box>
                              {biz.contact && (
                                <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                                  <PhoneIcon fontSize="small" color="action" />
                                  <Typography
                                    variant="body2"
                                    component="a"
                                    href={`tel:${biz.contact}`}
                                    sx={{ color: "primary.main", textDecoration: "none" }}
                                  >
                                    {biz.contact}
                                  </Typography>
                                </Box>
                              )}
                              {linkedPersonDetails?.name && (
                                <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                                  <PersonOutlineOutlinedIcon
                                    fontSize="small"
                                    color="action"
                                  />
                                  <Typography variant="body2">
                                    Owner: {linkedPersonDetails.name}
                                  </Typography>
                                </Box>
                              )}
                            </Stack>
                          </CardContent>
                        </Card>
                      ))}
                    </Stack>
                  )}
                  </ProfileCard>
                </Grid>
              </Grid>
              )}
            </Box>
          </Grid>
        )}

        {/* Push notification opt-in — only meaningful for your own account. */}
        {isOwnAccountView && currentUser && (
          <Grid size={{ xs: 12 }} sx={{ mt: { xs: 1, md: 2 } }}>
            <SectionHeading title="Notifications" subtitle="Requests to join your branch, birthdays and wishes from family." />
            <NotificationSettingsCard />
          </Grid>
        )}

        {isOwnAccountView && currentUser && (
          <Grid size={{ xs: 12 }} sx={{ mt: { xs: 1, md: 2 } }}>
            <SectionHeading title="Account" subtitle="Permanently delete your Kinvia account and the personal data tied to it." />
            <Paper elevation={2} sx={{ p: 3 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Family trees stay for your relatives; your sign-in, contact details,
                career profile, photos and wishes are removed.{" "}
                <Link component={RouterLink} to="/delete-account">What exactly is deleted</Link>
              </Typography>
              <DeleteAccountButton />
            </Paper>
          </Grid>
        )}

        {/* Every celebration this person has had, each a way into its own
            wall. Above the Wall section below, which only ever shows one
            thread at a time — this is how you reach the others. */}
        {effectivePersonId && (
          <Grid size={{ xs: 12 }} sx={{ mt: { xs: 1, md: 2 } }}>
            <SectionHeading title="Celebrations" subtitle="Birthdays, anniversaries and remembrance days, with the wishes left for each." />
            <CelebrationHistoryCard
              personId={effectivePersonId}
              personName={linkedPersonDetails?.name}
            />
          </Grid>
        )}


        {false && userProfile?.role === "admin" && (
          <Grid size={{ xs: 12 }}>
            <Paper elevation={2} sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Location Assignment Requests
              </Typography>
              <Divider sx={{ mb: 2 }} />

              {hasAssignedLocation ? (
                <Box sx={{ mb: 3 }}>
                  <Alert severity="info" sx={{ mb: 2 }}>
                    Your location assignment is already approved.
                  </Alert>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>
                    Assigned Location
                  </Typography>
                  <Box
                    sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1 }}
                  >
                    {(userProfile?.locations || []).map((vId) => {
                      const vName =
                        locations.find((v) => v.id === vId)?.name || vId;
                      return (
                        <Chip
                          key={vId}
                          label={vName}
                          color="success"
                          size="small"
                        />
                      );
                    })}
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    To change location assignment, contact superadmin at{" "}
                    <Link href="mailto:support@kinvia.in" underline="hover">
                      support@kinvia.in
                    </Link>
                    .
                  </Typography>
                </Box>
              ) : (
                <Stack spacing={2} sx={{ mb: 3 }}>
                  <FormControl fullWidth>
                    <InputLabel id="request-location-label">
                      Select Location
                    </InputLabel>
                    <Select
                      labelId="request-location-label"
                      value={requestLocationId}
                      label="Select Location"
                      onChange={(e) => setRequestLocationId(e.target.value)}
                    >
                      {locations.map((location) => (
                        <MenuItem key={location.id} value={location.id}>
                          {location.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <TextField
                    label="Request Note (Optional)"
                    multiline
                    rows={2}
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                  />
                  <Box>
                    <Button
                      variant="contained"
                      disabled={!requestLocationId || requestSubmitting}
                      onClick={handleSubmitLocationRequest}
                    >
                      {requestSubmitting ? "Submitting..." : "Raise Request"}
                    </Button>
                  </Box>
                </Stack>
              )}

              <Typography variant="subtitle1" sx={{ mb: 1 }}>
                My Requests
              </Typography>
              {myLocationRequests.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No requests submitted yet.
                </Typography>
              ) : (
                <List dense>
                  {myLocationRequests.map((req) => (
                    <ListItem
                      key={req.id}
                      sx={{ border: "1px solid #eee", borderRadius: 1, mb: 1 }}
                    >
                      <ListItemText
                        primary={req.locationName || req.locationId}
                        secondary={req.requestMessage || "No note"}
                      />
                      <Chip
                        size="small"
                        label={req.status}
                        color={
                          req.status === "approved"
                            ? "success"
                            : req.status === "rejected"
                              ? "error"
                              : "warning"
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </Paper>
          </Grid>
        )}
      </Grid>
      )}

      {/* Dialogs */}
      {effectivePersonId && (
        <ProfessionFormDialog
          open={openProfessionDialog}
          onClose={() => setOpenProfessionDialog(false)}
          peopleId={effectivePersonId}
          profile={professionProfile}
          onSaved={() => {
            setOpenProfessionDialog(false);
            setSuccess(
              professionProfile
                ? "Profession updated successfully."
                : "Profession added successfully.",
            );
            void refreshProfessions(effectivePersonId);
          }}
        />
      )}

      <BusinessFormDialog
        open={openBusinessDialog}
        onClose={handleCloseBusinessDialog}
        business={editingBusiness}
        personId={effectivePersonId}
        defaultContact={phoneFromCustomFields(personCustomFields)}
        onSaved={() => {
          setSuccess(
            editingBusiness ? "Business updated successfully." : "Business added successfully.",
          );
          if (effectivePersonId) {
            void refreshBusinesses(effectivePersonId);
          }
        }}
      />

      <Dialog
        open={Boolean(businessToDelete)}
        onClose={() => {
          if (!deletingBusiness) setBusinessToDelete(null);
        }}
      >
        <DialogTitle>Delete business</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete
            {businessToDelete?.name ? ` "${businessToDelete.name}"` : " this business"}? This
            action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setBusinessToDelete(null)}
            disabled={deletingBusiness}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirmDeleteBusiness}
            color="error"
            variant="contained"
            disabled={deletingBusiness}
          >
            {deletingBusiness ? "Deleting..." : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={openEditProfileDialog}
        onClose={() => setOpenEditProfileDialog(false)}
        fullScreen={isMobile}
      >
        <DialogTitle>Edit Profile</DialogTitle>
        <DialogContent>
          <Box
            sx={{
              pt: 1,
              minWidth: 300,
              display: "flex",
              flexDirection: "column",
              gap: 2,
            }}
          >
            <Box sx={{ display: "flex", justifyContent: "center" }}>
              {userProfile?.peopleId ? (
                <Suspense fallback={<Box sx={{ height: 112 }} />}>
                  <ImageCropper
                    currentPhoto={
                      profilePhotoUrl || linkedPersonDetails?.photoUrl || undefined
                    }
                    previewVariant="rounded"
                    onCropped={handleProfilePhotoUpload}
                    onRemove={handleProfilePhotoRemove}
                    uploading={profilePhotoUploading}
                    previewSize={112}
                  />
                </Suspense>
              ) : (
                <Alert severity="info">
                  Link your account to a family tree profile before adding a
                  profile image.
                </Alert>
              )}
            </Box>
            <TextField
              fullWidth
              label="Display Name"
              value={editProfileData.name}
              onChange={(e) =>
                setEditProfileData({ ...editProfileData, name: e.target.value })
              }
            />
            <TextField
              fullWidth
              label="Email"
              type="email"
              value={editProfileData.email}
              onChange={(e) =>
                setEditProfileData({
                  ...editProfileData,
                  email: e.target.value,
                })
              }
            />
            <TextField
              fullWidth
              label="Mobile Number"
              value={editProfileData.phone}
              disabled
              helperText="Mobile number is verified and cannot be edited here."
            />
            {canManagePerson ? (
              <>
                <Suspense fallback={<TextField fullWidth label="Date of Birth" />}>
                  <DatePicker
                    label="Date of Birth"
                    value={editProfileData.dob ? dayjs(editProfileData.dob) : null}
                    onChange={(value) =>
                      setEditProfileData({
                        ...editProfileData,
                        dob: value && value.isValid() ? value.format("YYYY-MM-DD") : "",
                      })
                    }
                    format="DD/MM/YYYY"
                    slotProps={{ textField: { fullWidth: true } }}
                  />
                </Suspense>
                <FormControl fullWidth>
                  <InputLabel id="profile-gender-label">Gender</InputLabel>
                  <Select
                    labelId="profile-gender-label"
                    label="Gender"
                    value={editProfileData.gender}
                    onChange={(e) =>
                      setEditProfileData({
                        ...editProfileData,
                        gender: e.target.value,
                      })
                    }
                  >
                    <MenuItem value="male">Male</MenuItem>
                    <MenuItem value="female">Female</MenuItem>
                    <MenuItem value="other">Other</MenuItem>
                  </Select>
                </FormControl>
              </>
            ) : null}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setOpenEditProfileDialog(false)}
            disabled={savingProfile}
          >
            Cancel
          </Button>
          <Button
            onClick={handleUpdateProfile}
            variant="contained"
            disabled={savingProfile}
            startIcon={savingProfile ? <CircularProgress size={16} /> : undefined}
          >
            {savingProfile ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* "Is this you?" — shared with the tree's person card. */}
      <SelfLinkConfirmDialog
        open={linkConfirmOpen}
        personId={selectedPerson?.id || null}
        onClose={() => setLinkConfirmOpen(false)}
        onDone={handleLinkDone}
      />

      <Dialog
        open={unlinkConfirmOpen}
        onClose={() => !unlinking && setUnlinkConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800 }}>Unlink this profile?</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2">
            Your account will no longer be linked to{" "}
            <strong>{linkedPersonDetails?.name || "this profile"}</strong>. Edit access you got
            from linking it is removed too; anything you were given separately stays.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            Afterwards you can link the right profile.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setUnlinkConfirmOpen(false)} disabled={unlinking}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disableElevation
            onClick={() => void handleUnlink()}
            disabled={unlinking}
            startIcon={unlinking ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            Unlink
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};
