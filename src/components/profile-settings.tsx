import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Clipboard from "expo-clipboard";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  AppIcon,
  Button,
  Card,
  IconButton,
  SectionTitle,
  SkeletonBlock,
} from "./ui";
import { ApiError } from "../lib/api";
import {
  deleteTeamCache,
  readTeamCache,
  writeTeamCache,
  type TeamCache,
  type TeamMember as CachedTeamMember,
  type TeamProfile as CachedTeamProfile,
} from "../lib/team-cache";
import { useAuth } from "../state/auth-state";
import {
  usePreferences,
  type ThemePreference,
} from "../state/preferences-state";
import { useCSSVariable } from "uniwind";

type TeamMember = CachedTeamMember;
type TeamProfile = CachedTeamProfile;
type TeamInvitation = {
  id: string;
  createdAt: string;
  name: string;
  uid: string;
};
type IncomingTeamInvitation = {
  id: string;
  createdAt: string;
  senderName: string;
};
type TeamInvitations = {
  incoming: IncomingTeamInvitation[];
  outgoing: TeamInvitation[];
};
type TeamEntryMode = "invite" | "manual";

type FocusedField =
  | "profileName"
  | "profilePhone"
  | "selfName"
  | "selfUid"
  | "memberName"
  | "memberUid"
  | "invitePhone"
  | null;

const DEFAULT_COUNTRY_CODE = "+91";

function withDefaultCountryCode(value: string) {
  const phone = value.trim();
  if (!phone || phone === DEFAULT_COUNTRY_CODE || phone.startsWith("+")) return phone;
  const digits = phone.replace(/\D/g, "");
  return digits ? `${DEFAULT_COUNTRY_CODE}${digits}` : phone;
}

const themeOptions: {
  value: ThemePreference;
  label: string;
  icon: "theme-light-dark" | "white-balance-sunny" | "moon-waning-crescent";
}[] = [
  { value: "system", label: "System", icon: "theme-light-dark" },
  { value: "light", label: "Light", icon: "white-balance-sunny" },
  { value: "dark", label: "Dark", icon: "moon-waning-crescent" },
];

function messageFor(error: unknown, fallback: string) {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return fallback;
}

export function ProfileSettings({
  onRefreshReady,
}: {
  onRefreshReady?: (refresh: () => Promise<void>) => void;
}) {
  const { user, request, updateProfile, signOut, notice } = useAuth();
  const {
    theme,
    setTheme,
    ready: preferencesReady,
    error: preferenceError,
  } = usePreferences();
  const placeholderColor = useCSSVariable("--color-app-muted");
  const accentColor = useCSSVariable("--color-app-accent");
  const dangerColor = useCSSVariable("--color-app-red");
  const memberUidInput = useRef<TextInput>(null);
  const selfUidInput = useRef<TextInput>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [focusedField, setFocusedField] = useState<FocusedField>(null);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileName, setProfileName] = useState(user?.displayName ?? "");
  const [profilePhone, setProfilePhone] = useState(user?.phone ?? DEFAULT_COUNTRY_CODE);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [teamInvitations, setTeamInvitations] = useState<TeamInvitations>({
    incoming: [],
    outgoing: [],
  });
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersLoadError, setMembersLoadError] = useState("");
  const [membersRefreshError, setMembersRefreshError] = useState("");
  const teamLoaded = useRef(false);
  const lastTeamLoadAttemptAt = useRef<number | null>(null);
  const inFlightTeamLoad = useRef<Promise<void> | null>(null);
  const teamUserId = useRef(user?.id ?? null);
  const activeTeamUserId = useRef(user?.id ?? null);
  const [teamExpanded, setTeamExpanded] = useState(true);
  const [teamProfile, setTeamProfile] = useState<TeamProfile | null>(null);
  const [selfEditing, setSelfEditing] = useState(false);
  const [selfName, setSelfName] = useState("");
  const [selfUid, setSelfUid] = useState("");
  const [selfSaving, setSelfSaving] = useState(false);
  const [selfError, setSelfError] = useState("");
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [teamEntryMode, setTeamEntryMode] = useState<TeamEntryMode>("invite");
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberName, setMemberName] = useState("");
  const [memberUid, setMemberUid] = useState("");
  const [memberSaving, setMemberSaving] = useState(false);
  const [memberDeletingIds, setMemberDeletingIds] = useState<Set<string>>(
    new Set(),
  );
  const [memberError, setMemberError] = useState("");
  const [invitationError, setInvitationError] = useState("");
  const [invitationBusyIds, setInvitationBusyIds] = useState<Set<string>>(new Set());
  const [invitePhone, setInvitePhone] = useState(DEFAULT_COUNTRY_CODE);
  const [copyError, setCopyError] = useState("");
  const [copiedEntry, setCopiedEntry] = useState<string | null>(null);
  const [themeSaving, setThemeSaving] = useState(false);
  const [themeError, setThemeError] = useState("");

  activeTeamUserId.current = user?.id ?? null;

  const hasSelfIdentity = Boolean(
    teamProfile?.bgmiName && teamProfile?.bgmiUid,
  );
  const totalPlayers =
    (hasSelfIdentity ? 1 : 0) + members.length + teamInvitations.outgoing.length;
  const openSlots = Math.max(0, 3 - members.length - teamInvitations.outgoing.length);
  const rosterComplete = hasSelfIdentity && members.length === 3;
  const showInitialSkeleton =
    membersLoading && !hasSelfIdentity && members.length === 0;
  const isRefreshingRoster = membersLoading && !showInitialSkeleton;
  const hasCollapsibleRoster = hasSelfIdentity && members.length > 0;
  const showRosterContents =
    !showInitialSkeleton && (!hasCollapsibleRoster || teamExpanded);
  const showSelfForm =
    selfEditing || (!hasSelfIdentity && !membersLoading && !membersLoadError);
  const canAddTeammate =
    hasSelfIdentity &&
    members.length + teamInvitations.outgoing.length < 3 &&
    !showInitialSkeleton &&
    !membersLoadError &&
    !memberFormOpen &&
    !selfEditing;

  const statusPillBg =
    isRefreshingRoster || showInitialSkeleton
      ? "bg-app-accent/15 border-app-accent/30"
      : membersLoadError
        ? "bg-app-red/15 border-app-red/30"
        : rosterComplete
          ? "bg-app-green/15 border-app-green/30"
          : "bg-app-raised border-app-border";

  const statusDotClass =
    isRefreshingRoster || showInitialSkeleton
      ? "bg-app-accent"
      : membersLoadError
        ? "bg-app-red"
        : rosterComplete
          ? "bg-app-green"
          : "bg-app-muted";

  const statusTextClass =
    isRefreshingRoster || showInitialSkeleton
      ? "text-app-accent"
      : membersLoadError
        ? "text-app-red"
        : rosterComplete
          ? "text-app-green"
          : "text-app-muted";

  const statusLabel =
    isRefreshingRoster || showInitialSkeleton
      ? "SYNCING"
      : membersLoadError
        ? "ERROR"
        : rosterComplete
          ? "4 / 4 READY"
          : `${totalPlayers} / 4 ${teamInvitations.outgoing.length ? "PENDING" : "OPEN"}`;

  const inputClass = (field: FocusedField) =>
    `min-h-11 rounded-xl border bg-app-raised px-3.5 text-sm font-medium text-app-text ${
      focusedField === field ? "border-app-accent" : "border-app-border"
    }`;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!profileEditing) {
      setProfileName(user?.displayName ?? "");
      setProfilePhone(user?.phone ?? DEFAULT_COUNTRY_CODE);
    }
  }, [profileEditing, user?.displayName, user?.phone]);

  useEffect(() => {
    const currentUserId = user?.id ?? null;
    if (teamUserId.current === currentUserId) return;
    teamUserId.current = currentUserId;
    teamLoaded.current = false;
    lastTeamLoadAttemptAt.current = null;
    inFlightTeamLoad.current = null;
    setMembers([]);
    setTeamInvitations({ incoming: [], outgoing: [] });
    setTeamProfile(null);
    setSelfName("");
    setSelfUid("");
    setMembersLoading(Boolean(currentUserId));
    setMembersLoadError("");
    setMembersRefreshError("");
    setTeamExpanded(true);
  }, [user?.id]);

  const storeTeamCache = useCallback(
    async (nextMembers: TeamMember[], nextProfile: TeamProfile | null) => {
      if (!user?.id) return;
      try {
        const cache: TeamCache = {
          version: 1,
          members: nextMembers,
          profile: nextProfile,
        };
        await writeTeamCache(user.id, cache);
        setMembersRefreshError("");
      } catch (error) {
        setMembersRefreshError(
          `Team data is saved, but its device cache could not be updated: ${messageFor(error, "Storage unavailable.")}`,
        );
      }
    },
    [user?.id],
  );

  const loadMembers = useCallback(
    async (options: { force?: boolean } = {}) => {
      const requestedUserId = user?.id ?? null;
      if (!requestedUserId) return;
      const pending = inFlightTeamLoad.current;
      if (pending) {
        await pending;
        return;
      }
      if (teamLoaded.current && !options.force) return;
      const lastAttemptAt = lastTeamLoadAttemptAt.current;
      if (
        !options.force &&
        lastAttemptAt !== null &&
        Date.now() - lastAttemptAt < 60_000
      ) {
        return;
      }

      const initialLoad = !teamLoaded.current;
      lastTeamLoadAttemptAt.current = Date.now();
      setMembersLoading(true);
      setMembersLoadError("");
      setMembersRefreshError("");

      const task = (async () => {
        try {
          const [savedMembers, savedProfile, savedInvitations] = await Promise.all([
            request<TeamMember[]>("/api/player/team-members"),
            request<TeamProfile>("/api/player/team-profile"),
            request<TeamInvitations>("/api/player/team-invitations"),
          ]);
          if (activeTeamUserId.current !== requestedUserId) return;
          setMembers(savedMembers);
          setTeamInvitations(savedInvitations);
          setTeamProfile(savedProfile);
          setSelfName(savedProfile.bgmiName ?? "");
          setSelfUid(savedProfile.bgmiUid ?? "");
          teamLoaded.current = true;
          setMembersLoadError("");
          await storeTeamCache(savedMembers, savedProfile);
        } catch (error) {
          if (activeTeamUserId.current !== requestedUserId) return;
          const serverMessage = messageFor(
            error,
            "Team members could not be loaded.",
          );
          try {
            const cached = await readTeamCache(requestedUserId);
            if (activeTeamUserId.current !== requestedUserId) return;
            if (cached) {
              setMembers(cached.members);
              setTeamProfile(cached.profile);
              setSelfName(cached.profile?.bgmiName ?? "");
              setSelfUid(cached.profile?.bgmiUid ?? "");
              teamLoaded.current = true;
              setMembersLoadError("");
              setMembersRefreshError(
                `Server team data could not be loaded: ${serverMessage} Showing your last saved team from this device.`,
              );
            } else if (initialLoad) {
              setMembersLoadError(serverMessage);
            } else {
              setMembersRefreshError(serverMessage);
            }
          } catch (cacheError) {
            const combinedMessage = `${serverMessage} Saved team cache unavailable: ${messageFor(cacheError, "Device storage could not be read.")}`;
            if (initialLoad) setMembersLoadError(combinedMessage);
            else setMembersRefreshError(combinedMessage);
          }
        } finally {
          if (activeTeamUserId.current === requestedUserId) {
            setMembersLoading(false);
          }
        }
      })();
      inFlightTeamLoad.current = task;

      try {
        await task;
      } finally {
        if (inFlightTeamLoad.current === task) inFlightTeamLoad.current = null;
      }
    },
    [request, storeTeamCache, user?.id],
  );

  const refreshTeam = useCallback(
    () => loadMembers({ force: true }),
    [loadMembers],
  );

  useEffect(() => {
    onRefreshReady?.(refreshTeam);
  }, [onRefreshReady, refreshTeam]);

  useFocusEffect(
    useCallback(() => {
      void loadMembers({ force: true });
    }, [loadMembers]),
  );

  const saveProfile = async () => {
    const nextName = profileName.trim();
    const rawPhone = withDefaultCountryCode(profilePhone);
    const nextPhone = rawPhone === DEFAULT_COUNTRY_CODE ? null : rawPhone || null;
    if (nextName.length < 2 || nextName.length > 60) {
      setProfileError("Name must be between 2 and 60 characters.");
      return;
    }
    setProfileSaving(true);
    setProfileError("");
    try {
      await updateProfile(nextName, nextPhone || null);
      setProfileEditing(false);
      setFocusedField(null);
    } catch (error) {
      setProfileError(messageFor(error, "Profile could not be saved."));
    } finally {
      setProfileSaving(false);
    }
  };

  const saveTeamProfile = async () => {
    const nextName = selfName.trim();
    const nextUid = selfUid.trim();
    if (
      nextName.length < 2 ||
      nextName.length > 60 ||
      nextUid.length < 1 ||
      nextUid.length > 100
    ) {
      setSelfError("Enter a BGMI name (2-60 characters) and UID.");
      return;
    }
    setSelfSaving(true);
    setSelfError("");
    try {
      const updatedProfile = await request<TeamProfile>(
        "/api/player/team-profile",
        {
          method: "PATCH",
          body: { bgmiName: nextName, bgmiUid: nextUid },
        },
      );
      setTeamProfile(updatedProfile);
      await storeTeamCache(members, updatedProfile);
      setSelfEditing(false);
      setFocusedField(null);
    } catch (error) {
      setSelfError(messageFor(error, "Your BGMI details could not be saved."));
    } finally {
      setSelfSaving(false);
    }
  };

  const cancelTeamProfileEdit = () => {
    setSelfName(teamProfile?.bgmiName ?? "");
    setSelfUid(teamProfile?.bgmiUid ?? "");
    setSelfEditing(false);
    setSelfError("");
    setFocusedField(null);
  };

  const onSignOut = async () => {
    setSigningOut(true);
    setSignOutError("");
    try {
      await signOut();
    } catch {
      setSignOutError("Server could not revoke the session.");
    } finally {
      if (user?.id) {
        try {
          await deleteTeamCache(user.id);
        } catch (error) {
          setSignOutError(
            `Signed out, but saved team data could not be removed from this device: ${messageFor(error, "Storage unavailable.")}`,
          );
        }
      }
      setSigningOut(false);
    }
  };

  const cancelProfileEdit = () => {
    setProfileName(user?.displayName ?? "");
    setProfilePhone(user?.phone ?? DEFAULT_COUNTRY_CODE);
    setProfileEditing(false);
    setProfileError("");
    setFocusedField(null);
  };

  const openNewMemberForm = () => {
    if (
      !hasSelfIdentity ||
      members.length + teamInvitations.outgoing.length >= 3 ||
      selfEditing
    ) return;
    setEditingMemberId(null);
    setTeamEntryMode("invite");
    setMemberName("");
    setMemberUid("");
    setInvitePhone(DEFAULT_COUNTRY_CODE);
    setMemberError("");
    setInvitationError("");
    setTeamExpanded(true);
    setMemberFormOpen(true);
  };

  const openMemberForEdit = (member: TeamMember) => {
    setEditingMemberId(member.id);
    setTeamEntryMode("manual");
    setMemberName(member.name);
    setMemberUid(member.uid);
    setMemberError("");
    setMemberFormOpen(true);
  };

  const copyTeamUid = async (uid: string, entryKey: string) => {
    try {
      await Clipboard.setStringAsync(uid);
      setCopiedEntry(entryKey);
      setCopyError("");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedEntry((curr) => (curr === entryKey ? null : curr));
      }, 2000);
    } catch (error) {
      setCopyError(messageFor(error, "UID could not be copied."));
    }
  };

  const closeMemberForm = () => {
    setMemberFormOpen(false);
    setEditingMemberId(null);
    setTeamEntryMode("invite");
    setMemberName("");
    setMemberUid("");
    setMemberError("");
    setInvitationError("");
    setInvitePhone(DEFAULT_COUNTRY_CODE);
    setFocusedField(null);
  };

  const saveMember = async () => {
    const nextName = memberName.trim();
    const nextUid = memberUid.trim();
    if (
      !editingMemberId &&
      members.length + teamInvitations.outgoing.length >= 3
    ) {
      setMemberError("A team can have up to three teammates plus you.");
      return;
    }
    if (nextName.length < 2 || nextName.length > 60) {
      setMemberError("Name must be between 2 and 60 characters.");
      return;
    }
    if (nextUid.length < 1 || nextUid.length > 100) {
      setMemberError("UID must be between 1 and 100 characters.");
      return;
    }
    setMemberSaving(true);
    setMemberError("");
    try {
      if (editingMemberId) {
        const updated = await request<TeamMember>(
          `/api/player/team-members/${encodeURIComponent(editingMemberId)}`,
          { method: "PATCH", body: { name: nextName, uid: nextUid } },
        );
        const updatedMembers = members.map((member) =>
          member.id === updated.id ? updated : member,
        );
        setMembers(updatedMembers);
        await storeTeamCache(updatedMembers, teamProfile);
      } else {
        const created = await request<TeamMember>("/api/player/team-members", {
          method: "POST",
          body: { name: nextName, uid: nextUid },
        });
        const updatedMembers = [...members, created];
        setMembers(updatedMembers);
        await storeTeamCache(updatedMembers, teamProfile);
      }
      closeMemberForm();
    } catch (error) {
      setMemberError(messageFor(error, "Team member could not be saved."));
    } finally {
      setMemberSaving(false);
    }
  };

  const sendTeamInvitation = async () => {
    const phone = withDefaultCountryCode(invitePhone);
    if (!/^\+[1-9][\d\s()-]{7,19}$/.test(phone)) {
      setInvitationError("Enter the teammate’s number with country code, such as +91 98765 43210.");
      return;
    }
    setInvitationError("");
    setMemberSaving(true);
    try {
      await request<TeamInvitation>("/api/player/team-invitations", {
        method: "POST",
        body: { phone },
      });
      setInvitePhone(DEFAULT_COUNTRY_CODE);
      await refreshTeam();
      closeMemberForm();
    } catch (error) {
      setInvitationError(messageFor(error, "Teammate request could not be sent."));
    } finally {
      setMemberSaving(false);
    }
  };

  const decideTeamInvitation = async (
    invitationId: string,
    decision: "ACCEPT" | "DECLINE",
  ) => {
    setInvitationBusyIds((current) => new Set(current).add(invitationId));
    setInvitationError("");
    try {
      await request(`/api/player/team-invitations/${encodeURIComponent(invitationId)}`, {
        method: "PATCH",
        body: { decision },
      });
      await refreshTeam();
    } catch (error) {
      setInvitationError(messageFor(error, "Teammate request could not be updated."));
    } finally {
      setInvitationBusyIds((current) => {
        const next = new Set(current);
        next.delete(invitationId);
        return next;
      });
    }
  };

  const cancelTeamInvitation = async (invitationId: string) => {
    setInvitationBusyIds((current) => new Set(current).add(invitationId));
    setInvitationError("");
    try {
      await request<void>(`/api/player/team-invitations/${encodeURIComponent(invitationId)}`, {
        method: "DELETE",
      });
      await refreshTeam();
    } catch (error) {
      setInvitationError(messageFor(error, "Pending teammate request could not be cancelled."));
    } finally {
      setInvitationBusyIds((current) => {
        const next = new Set(current);
        next.delete(invitationId);
        return next;
      });
    }
  };

  const removeMember = async (member: TeamMember) => {
    setMemberDeletingIds((current) => new Set(current).add(member.id));
    setMemberError("");
    try {
      await request<void>(
        `/api/player/team-members/${encodeURIComponent(member.id)}`,
        { method: "DELETE" },
      );
      const updatedMembers = members.filter((item) => item.id !== member.id);
      setMembers(updatedMembers);
      await storeTeamCache(updatedMembers, teamProfile);
    } catch (error) {
      setMemberError(messageFor(error, "Team member could not be removed."));
    } finally {
      setMemberDeletingIds((current) => {
        const next = new Set(current);
        next.delete(member.id);
        return next;
      });
    }
  };

  const confirmRemoveMember = (member: TeamMember) => {
    Alert.alert(
      "Remove team member?",
      `Remove ${member.name} from your team?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => void removeMember(member),
        },
      ],
    );
  };

  const chooseTheme = async (nextTheme: ThemePreference) => {
    setThemeSaving(true);
    setThemeError("");
    try {
      await setTheme(nextTheme);
    } catch (error) {
      setThemeError(messageFor(error, "Theme preference could not be saved."));
    } finally {
      setThemeSaving(false);
    }
  };

  const inputPlaceholderColor =
    typeof placeholderColor === "string" ? placeholderColor : "#94a3b8";
  const resolvedAccentColor =
    typeof accentColor === "string" ? accentColor : "#f5b800";
  const resolvedDangerColor =
    typeof dangerColor === "string" ? dangerColor : "#ff8c82";
  const profileInitials =
    user?.displayName
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "P";

  const slotBarClass = (slotIndex: number) => {
    if (slotIndex === 0) {
      return hasSelfIdentity ? "bg-app-cyan" : "bg-app-border/70";
    }
    if (slotIndex <= members.length) {
      return rosterComplete ? "bg-app-green" : "bg-app-accent";
    }
    if (slotIndex <= members.length + teamInvitations.outgoing.length) {
      return "bg-app-orange";
    }
    return "bg-app-border/70";
  };

  const renderRosterHeaderContent = () => (
    <>
      <View className="min-w-0 flex-1 pr-3">
        <View className="flex-row items-center gap-2">
          <Text className="text-[11px] font-extrabold uppercase tracking-[1.2px] text-app-muted">
            Lobby Players
          </Text>
          <View
            className={`flex-row items-center gap-1.5 rounded-full border px-2 py-0.5 ${statusPillBg}`}
          >
            {isRefreshingRoster ? (
              <ActivityIndicator size="small" color={resolvedAccentColor} />
            ) : (
              <View
                accessibilityElementsHidden
                className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`}
              />
            )}
            <Text
              className={`text-[10px] font-extrabold tracking-wide ${statusTextClass}`}
            >
              {statusLabel}
            </Text>
          </View>
        </View>

        {/* 4-slot squad completion strip */}
        <View className="mt-2 flex-row gap-1.5">
          {[0, 1, 2, 3].map((slot) => (
            <View
              key={`slot-bar-${slot}`}
              className={`h-1 flex-1 rounded-full ${slotBarClass(slot)}`}
            />
          ))}
        </View>
      </View>

      {hasCollapsibleRoster ? (
        <View className="h-8 w-8 items-center justify-center rounded-lg border border-app-border/70 bg-app-raised">
          <AppIcon
            name={teamExpanded ? "chevron-up" : "chevron-down"}
            size={18}
            tone="muted"
          />
        </View>
      ) : null}
    </>
  );

  return (
    <>
      {/* ── PROFILE HEADER CARD ── */}
      <Card className="overflow-hidden border-app-border/80 p-0">
        <View className="h-[3px] w-full bg-app-accent" />
        <LinearGradient
          colors={["rgba(245,184,0,0.09)", "rgba(245,184,0,0.0)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="p-4"
        >
          <View className="flex-row items-center gap-3.5">
            <View className="h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-app-accent/40 bg-app-accent">
              <Text className="text-lg font-black tracking-tight text-app-accent-foreground">
                {profileInitials}
              </Text>
            </View>
            <View className="min-w-0 flex-1">
              <Text
                numberOfLines={1}
                className="text-[17px] font-black tracking-tight text-app-text"
              >
                {user?.displayName ?? "Player"}
              </Text>
              <Text numberOfLines={1} className="mt-0.5 text-xs text-app-muted">
                {user?.email ?? ""}
              </Text>
            </View>
            <IconButton
              disabled={profileSaving || signingOut}
              hitSlop={4}
              label={profileEditing ? "Cancel profile edit" : "Edit profile"}
              onPress={
                profileEditing
                  ? cancelProfileEdit
                  : () => {
                      setProfileError("");
                      setProfileEditing(true);
                    }
              }
            >
              <AppIcon
                name={profileEditing ? "close" : "pencil-outline"}
                size={18}
                tone={profileEditing ? "red" : "muted"}
              />
            </IconButton>
          </View>

          <View className="mt-2.5 flex-row items-center gap-2">
            <View
              className="h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-app-border bg-app-surface"
            >
              <AppIcon
                name="phone-outline"
                size={15}
                tone="muted"
              />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-[9px] font-bold uppercase tracking-wider text-app-muted">
                Mobile number
              </Text>
              <Text
                numberOfLines={1}
                selectable={Boolean(user?.phone)}
                className="text-xs font-medium text-app-text"
              >
                {user?.phone ?? "No number saved"}
              </Text>
            </View>
          </View>

          {/* Compact player summary pills */}
          {!profileEditing ? (
            <View className="mt-3.5 flex-row flex-wrap items-center gap-2 border-t border-app-border/60 pt-3">
              <View
                className={`flex-row items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                  hasSelfIdentity
                    ? "border-app-cyan/30 bg-app-cyan/10"
                    : "border-app-accent/30 bg-app-accent-soft"
                }`}
              >
                <View
                  accessibilityElementsHidden
                  className={`h-1.5 w-1.5 rounded-full ${
                    hasSelfIdentity ? "bg-app-cyan" : "bg-app-accent"
                  }`}
                />
                <Text
                  numberOfLines={1}
                  className={`max-w-[160px] text-[11px] font-bold ${
                    hasSelfIdentity ? "text-app-cyan" : "text-app-accent"
                  }`}
                >
                  {hasSelfIdentity
                    ? `IGN · ${teamProfile?.bgmiName}`
                    : showInitialSkeleton
                      ? "Loading IGN…"
                      : "BGMI setup needed"}
                </Text>
              </View>

              {!showInitialSkeleton && !membersLoadError ? (
                <View
                  className={`rounded-lg border px-2.5 py-1 ${
                    totalPlayers === 4
                      ? "border-app-green/30 bg-app-green/10"
                      : "border-app-border bg-app-surface"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      totalPlayers === 4 ? "text-app-green" : "text-app-muted"
                    }`}
                  >
                    Squad {totalPlayers}/4
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {profileEditing ? (
            <View className="mt-4 border-t border-app-border/60 pt-4">
              <View className="mb-1.5 flex-row items-center justify-between">
                <Text className="text-[11px] font-bold uppercase tracking-wider text-app-muted">
                  Display name
                </Text>
                <Text className="text-[11px] font-semibold text-app-muted">
                  {profileName.trim().length}/60
                </Text>
              </View>
              <TextInput
                accessibilityLabel="Display name"
                autoCapitalize="words"
                autoCorrect={false}
                className={inputClass("profileName")}
                maxLength={60}
                onBlur={() => setFocusedField(null)}
                onChangeText={setProfileName}
                onFocus={() => setFocusedField("profileName")}
                onSubmitEditing={() => void saveProfile()}
                placeholder="Your name"
                placeholderTextColor={inputPlaceholderColor}
                returnKeyType="done"
                value={profileName}
              />
              <Text className="mb-1.5 mt-3 text-[11px] font-bold uppercase tracking-wider text-app-muted">
                Mobile number
              </Text>
              <TextInput
                accessibilityLabel="Mobile number"
                autoCapitalize="none"
                autoCorrect={false}
                className={inputClass("profilePhone")}
                keyboardType="phone-pad"
                maxLength={24}
                onBlur={() => setFocusedField(null)}
                onChangeText={setProfilePhone}
                onFocus={() => setFocusedField("profilePhone")}
                onSubmitEditing={() => void saveProfile()}
                placeholder="+91 98765 43210"
                placeholderTextColor={inputPlaceholderColor}
                returnKeyType="done"
                value={profilePhone}
              />
              <Text className="mt-1 text-[10px] leading-4 text-app-muted">
                Saved without OTP verification. Teammates can use this number to find your account.
              </Text>
              {profileError ? (
                <Text className="mt-2 text-xs leading-4 text-app-red">
                  {profileError}
                </Text>
              ) : null}
              <View className="mt-3 flex-row gap-2.5">
                <Button
                  className="flex-1"
                  disabled={profileSaving}
                  label={profileSaving ? "Saving…" : "Save changes"}
                  onPress={() => void saveProfile()}
                />
                <Button
                  disabled={profileSaving}
                  label="Cancel"
                  onPress={cancelProfileEdit}
                  variant="secondary"
                />
              </View>
            </View>
          ) : null}
        </LinearGradient>
      </Card>

      {/* ── TEAM ROSTER ── */}
      <SectionTitle
        title="Team Roster"
        action={
          canAddTeammate && hasCollapsibleRoster && !teamExpanded ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add teammate"
              className="flex-row items-center gap-1 rounded-full border border-app-accent/35 bg-app-accent-soft px-3 py-1.5 active:opacity-75"
              onPress={openNewMemberForm}
            >
              <AppIcon name="plus" size={14} tone="accent" />
              <Text className="text-[11px] font-extrabold uppercase tracking-wide text-app-accent">
                Add player
              </Text>
            </Pressable>
          ) : null
        }
      />

      <Card className="overflow-hidden border-app-border/80 p-0">
        {hasCollapsibleRoster ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Players ${members.length + 1} of 4`}
            accessibilityState={{ expanded: teamExpanded }}
            className="flex-row items-center border-b border-app-border/70 bg-app-surface px-3.5 py-3 active:bg-app-raised"
            onPress={() => setTeamExpanded((expanded) => !expanded)}
          >
            {renderRosterHeaderContent()}
          </Pressable>
        ) : (
          <View className="flex-row items-center border-b border-app-border/70 bg-app-surface px-3.5 py-3">
            {renderRosterHeaderContent()}
          </View>
        )}

        <View className="p-3">
          {showSelfForm ? (
            <View className="mb-2.5 rounded-xl border border-app-accent/30 bg-app-accent-soft p-2.5">
              <Text className="mb-1 text-xs font-extrabold text-app-text">
                {hasSelfIdentity
                  ? "Edit your BGMI details"
                  : "Enter your BGMI name and UID"}
              </Text>
              {!hasSelfIdentity ? (
                <Text className="mb-2.5 text-[10px] leading-4 text-app-muted">
                  You are Player 1. Save your details to unlock teammate slots.
                </Text>
              ) : null}
              <View className="flex-row gap-2">
                <TextInput
                  accessibilityLabel="Your BGMI name"
                  autoCapitalize="words"
                  autoCorrect={false}
                  className={`min-h-10 min-w-0 flex-1 rounded-lg border bg-app-raised px-2.5 text-xs font-medium text-app-text ${
                    focusedField === "selfName"
                      ? "border-app-accent"
                      : "border-app-border"
                  }`}
                  maxLength={60}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={setSelfName}
                  onFocus={() => setFocusedField("selfName")}
                  onSubmitEditing={() => selfUidInput.current?.focus()}
                  placeholder="BGMI Name"
                  placeholderTextColor={inputPlaceholderColor}
                  returnKeyType="next"
                  value={selfName}
                />
                <TextInput
                  accessibilityLabel="Your BGMI UID"
                  autoCapitalize="none"
                  autoCorrect={false}
                  className={`min-h-10 min-w-0 flex-1 rounded-lg border bg-app-raised px-2.5 text-xs font-medium text-app-text ${
                    focusedField === "selfUid"
                      ? "border-app-accent"
                      : "border-app-border"
                  }`}
                  maxLength={100}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={setSelfUid}
                  onFocus={() => setFocusedField("selfUid")}
                  onSubmitEditing={() => void saveTeamProfile()}
                  placeholder="Game UID"
                  placeholderTextColor={inputPlaceholderColor}
                  ref={selfUidInput}
                  returnKeyType="done"
                  value={selfUid}
                />
              </View>
              {selfError ? (
                <Text className="mt-1.5 text-xs leading-4 text-app-red">
                  {selfError}
                </Text>
              ) : null}
              <View className="mt-2 flex-row gap-2">
                <Button
                  className="flex-1"
                  disabled={selfSaving}
                  label={selfSaving ? "Saving…" : hasSelfIdentity ? "Save changes" : "Save"}
                  onPress={() => void saveTeamProfile()}
                />
                {hasSelfIdentity ? (
                  <Button
                    className="flex-1"
                    disabled={selfSaving}
                    label="Cancel"
                    onPress={cancelTeamProfileEdit}
                    variant="secondary"
                  />
                ) : null}
              </View>
            </View>
          ) : showRosterContents && hasSelfIdentity ? (
            /* ── PLAYER 1 (YOU) HIGHLIGHTED CARD ── */
            <View className="mb-2 flex-row items-center gap-2.5 rounded-xl border border-app-cyan/35 bg-app-cyan/10 p-2.5">
              <View className="h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-cyan/50 bg-app-cyan/15">
                <Text className="text-sm font-black text-app-cyan">1</Text>
              </View>
              <View className="min-w-0 flex-1">
                <View className="flex-row items-center gap-1.5">
                  <View className="rounded bg-app-cyan/20 px-1.5 py-0.5">
                    <Text className="text-[9px] font-black uppercase tracking-wider text-app-cyan">
                      You
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    className="min-w-0 flex-1 text-sm font-extrabold text-app-text"
                  >
                    {teamProfile?.bgmiName}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    copiedEntry === "self"
                      ? "BGMI UID copied"
                      : "Copy your BGMI UID"
                  }
                  className="mt-1 flex-row items-center gap-1.5 self-start active:opacity-70"
                  hitSlop={6}
                  onPress={() =>
                    void copyTeamUid(teamProfile?.bgmiUid ?? "", "self")
                  }
                >
                  <Text
                    numberOfLines={1}
                    selectable
                    className="text-xs font-medium text-app-muted"
                  >
                    UID · {teamProfile?.bgmiUid}
                  </Text>
                  {copiedEntry === "self" ? (
                    <View className="flex-row items-center gap-0.5 rounded bg-app-green/15 px-1.5 py-0.5">
                      <AppIcon name="check" size={11} tone="green" />
                      <Text className="text-[9px] font-black uppercase tracking-wide text-app-green">
                        Copied
                      </Text>
                    </View>
                  ) : (
                    <AppIcon name="content-copy" size={13} tone="muted" />
                  )}
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit your BGMI details"
                disabled={selfSaving || memberFormOpen}
                className={`h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-cyan/30 bg-app-cyan/15 ${
                  selfSaving || memberFormOpen
                    ? "opacity-40"
                    : "active:bg-app-cyan/25"
                }`}
                hitSlop={2}
                onPress={() => {
                  setSelfError("");
                  setSelfEditing(true);
                }}
              >
                <AppIcon name="pencil-outline" size={16} tone="cyan" />
              </Pressable>
            </View>
          ) : null}

          {showRosterContents && teamInvitations.incoming.length > 0 ? (
            <View className="mb-2.5 gap-2">
              <Text className="text-[10px] font-extrabold uppercase tracking-wider text-app-muted">
                Squad requests
              </Text>
              {teamInvitations.incoming.map((invitation) => {
                const busy = invitationBusyIds.has(invitation.id);
                return (
                  <View
                    key={invitation.id}
                    className="rounded-xl border border-app-orange/30 bg-app-orange/10 p-3"
                  >
                    <Text className="text-sm font-extrabold text-app-text">
                      {invitation.senderName} wants you on their squad
                    </Text>
                    <Text className="mt-1 text-[11px] leading-4 text-app-muted">
                      Confirm to add each other’s saved BGMI name and UID to both squads.
                    </Text>
                    <View className="mt-3 flex-row gap-2.5">
                      <Button
                        className="flex-1"
                        disabled={busy}
                        label={busy ? "Saving…" : "Confirm"}
                        onPress={() => void decideTeamInvitation(invitation.id, "ACCEPT")}
                      />
                      <Button
                        className="flex-1"
                        disabled={busy}
                        label="Decline"
                        onPress={() => void decideTeamInvitation(invitation.id, "DECLINE")}
                        variant="secondary"
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          {memberFormOpen ? (
            <View className="mb-2.5 rounded-xl border border-app-border bg-app-surface p-3.5">
              <Text className="text-sm font-extrabold text-app-text">
                {editingMemberId ? "Edit teammate" : "Add teammate"}
              </Text>
              {!editingMemberId ? (
                <>
                  <Text className="mt-1 text-xs leading-5 text-app-muted">
                    Choose how to add a player to your squad.
                  </Text>
                  <View className="mt-3 flex-row gap-2">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: teamEntryMode === "invite" }}
                      className={`min-h-11 flex-1 items-center justify-center rounded-xl border px-2 ${
                        teamEntryMode === "invite"
                          ? "border-app-accent bg-app-accent"
                          : "border-app-border bg-app-raised"
                      }`}
                      onPress={() => {
                        setTeamEntryMode("invite");
                        setMemberError("");
                        setInvitationError("");
                      }}
                    >
                      <View className="flex-row items-center gap-1.5">
                        {teamEntryMode === "invite" ? (
                          <AppIcon name="check" size={13} tone="background" />
                        ) : null}
                        <Text
                          className={`text-center text-xs font-extrabold ${
                            teamEntryMode === "invite"
                              ? "text-app-accent-foreground"
                              : "text-app-muted"
                          }`}
                        >
                          Invite by phone
                        </Text>
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: teamEntryMode === "manual" }}
                      className={`min-h-11 flex-1 items-center justify-center rounded-xl border px-2 ${
                        teamEntryMode === "manual"
                          ? "border-app-accent bg-app-accent"
                          : "border-app-border bg-app-raised"
                      }`}
                      onPress={() => {
                        setTeamEntryMode("manual");
                        setMemberError("");
                        setInvitationError("");
                      }}
                    >
                      <View className="flex-row items-center gap-1.5">
                        {teamEntryMode === "manual" ? (
                          <AppIcon name="check" size={13} tone="background" />
                        ) : null}
                        <Text
                          className={`text-center text-xs font-extrabold ${
                            teamEntryMode === "manual"
                              ? "text-app-accent-foreground"
                              : "text-app-muted"
                          }`}
                        >
                          Add manually
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {!editingMemberId && teamEntryMode === "invite" ? (
                <>
                  <Text className="mb-1 mt-3 text-[10px] font-bold uppercase tracking-wider text-app-muted">
                    Phone linked to their BGE account
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <TextInput
                      accessibilityLabel="Phone linked to teammate's BGE account"
                      autoCapitalize="none"
                      autoCorrect={false}
                      className={`min-h-11 min-w-0 flex-1 rounded-xl border bg-app-raised px-3.5 text-sm font-medium text-app-text ${
                        focusedField === "invitePhone"
                          ? "border-app-accent"
                          : "border-app-border"
                      }`}
                      keyboardType="phone-pad"
                      maxLength={24}
                      onBlur={() => setFocusedField(null)}
                      onChangeText={setInvitePhone}
                      onFocus={() => setFocusedField("invitePhone")}
                      onSubmitEditing={() => void sendTeamInvitation()}
                      placeholder="+91 mobile number"
                      placeholderTextColor={inputPlaceholderColor}
                      returnKeyType="done"
                      value={invitePhone}
                    />
                  </View>
                  <Text className="mt-2 text-xs leading-5 text-app-muted">
                    Enter the number on their BGE profile. When they accept, both players’ BGMI names and UIDs are added to each other’s squads—no UID entry needed.
                  </Text>
                  {invitationError ? (
                    <Text className="mt-2 text-xs leading-4 text-app-red">
                      {invitationError}
                    </Text>
                  ) : null}
                </>
              ) : null}
              {teamEntryMode === "manual" ? (
                <>
                  {!editingMemberId ? (
                    <Text className="mb-3 mt-3 text-xs leading-5 text-app-muted">
                      Add a teammate by BGMI name and UID without sending a BGE squad request.
                    </Text>
                  ) : null}
                  <Text className="mb-1 text-[10px] font-bold uppercase tracking-wider text-app-muted">
                    Player name
                  </Text>
                  <TextInput
                    accessibilityLabel="Team member name"
                    autoCapitalize="words"
                    autoCorrect={false}
                    className={inputClass("memberName")}
                    maxLength={60}
                    onBlur={() => setFocusedField(null)}
                    onChangeText={setMemberName}
                    onFocus={() => setFocusedField("memberName")}
                    onSubmitEditing={() => memberUidInput.current?.focus()}
                    placeholder="Teammate's BGMI name"
                    placeholderTextColor={inputPlaceholderColor}
                    returnKeyType="next"
                    value={memberName}
                  />
                  <Text className="mb-1 mt-2.5 text-[10px] font-bold uppercase tracking-wider text-app-muted">
                    BGMI UID
                  </Text>
                  <TextInput
                    accessibilityLabel="Team member BGMI UID"
                    autoCapitalize="none"
                    autoCorrect={false}
                    className={inputClass("memberUid")}
                    maxLength={100}
                    onBlur={() => setFocusedField(null)}
                    onChangeText={setMemberUid}
                    onFocus={() => setFocusedField("memberUid")}
                    onSubmitEditing={() => void saveMember()}
                    placeholder="Teammate's UID"
                    placeholderTextColor={inputPlaceholderColor}
                    ref={memberUidInput}
                    returnKeyType="done"
                    value={memberUid}
                  />
                  {memberError ? (
                    <Text className="mt-2 text-xs leading-4 text-app-red">
                      {memberError}
                    </Text>
                  ) : null}
                </>
              ) : null}
              <View className="mt-3.5 gap-2.5">
                {teamEntryMode === "invite" && !editingMemberId ? (
                  <Button
                    className="w-full"
                    disabled={memberSaving}
                    label={memberSaving ? "Sending request…" : "Send squad request"}
                    onPress={() => void sendTeamInvitation()}
                  />
                ) : (
                  <Button
                    className="w-full"
                    disabled={memberSaving}
                    label={memberSaving ? "Saving…" : editingMemberId ? "Save" : "Add to my squad"}
                    onPress={() => void saveMember()}
                  />
                )}
                <Button
                  className="w-full"
                  disabled={memberSaving}
                  label="Cancel"
                  onPress={closeMemberForm}
                  variant="secondary"
                />
              </View>
              {teamEntryMode === "invite" && !editingMemberId && memberError ? (
                <Text className="mt-2 text-xs leading-4 text-app-red">
                  {memberError}
                </Text>
              ) : null}
            </View>
          ) : null}

          {showRosterContents && teamInvitations.outgoing.length > 0 ? (
            <View className="mb-2.5 gap-2">
              {teamInvitations.outgoing.map((invitation) => {
                const busy = invitationBusyIds.has(invitation.id);
                return (
                  <View
                    key={invitation.id}
                    className="flex-row items-center gap-2.5 rounded-xl border border-app-orange/30 bg-app-orange/10 p-2.5"
                  >
                    <View className="h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-orange/30 bg-app-orange/10">
                      <AppIcon name="clock-outline" size={17} tone="orange" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <View className="flex-row items-center gap-1.5">
                        <Text numberOfLines={1} className="min-w-0 flex-1 text-sm font-extrabold text-app-text">
                          {invitation.name}
                        </Text>
                        <Text className="text-[9px] font-black uppercase tracking-wide text-app-orange">
                          Pending
                        </Text>
                      </View>
                      <Text numberOfLines={1} className="mt-1 text-xs text-app-muted">
                        UID · {invitation.uid}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Cancel pending request for ${invitation.name}`}
                      accessibilityState={{ disabled: busy }}
                      className={`h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-border bg-app-raised ${
                        busy ? "opacity-50" : "active:opacity-75"
                      }`}
                      disabled={busy}
                      onPress={() => void cancelTeamInvitation(invitation.id)}
                    >
                      {busy ? (
                        <ActivityIndicator size="small" color={resolvedAccentColor} />
                      ) : (
                        <AppIcon name="close" size={16} tone="muted" />
                      )}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}

          {showInitialSkeleton ? (
            <View accessibilityLabel="Loading team members" className="gap-2">
              {Array.from({ length: 2 }, (_, index) => (
                <View
                  key={`team-skeleton-${index}`}
                  className="flex-row items-center gap-2.5 rounded-xl border border-app-border/60 bg-app-surface p-2.5"
                >
                  <SkeletonBlock className="h-9 w-9 rounded-lg" />
                  <View className="min-w-0 flex-1 gap-1.5">
                    <SkeletonBlock className="h-3 w-28 rounded" />
                    <SkeletonBlock className="h-2.5 w-20 rounded" />
                  </View>
                  <SkeletonBlock className="h-9 w-9 rounded-lg" />
                </View>
              ))}
            </View>
          ) : membersLoadError ? (
            <View className="flex-row items-start gap-2 rounded-xl border border-app-red/25 bg-app-red/10 p-3">
              <AppIcon name="alert-circle-outline" size={16} tone="red" />
              <Text className="flex-1 text-xs leading-5 text-app-red">
                {membersLoadError}
              </Text>
            </View>
          ) : null}

          {membersRefreshError ? (
            <View className="mb-2 flex-row items-start gap-2 rounded-xl border border-app-red/25 bg-app-red/10 p-3">
              <AppIcon name="alert-circle-outline" size={16} tone="red" />
              <Text className="flex-1 text-xs leading-5 text-app-red">
                {membersRefreshError}
              </Text>
            </View>
          ) : null}

          {!showInitialSkeleton &&
          !membersLoadError &&
          members.length > 0 &&
          showRosterContents ? (
            <View className="gap-2">
              {members.map((member, index) => {
                const deleting = memberDeletingIds.has(member.id);
                return (
                  <View
                    key={member.id}
                    className="flex-row items-center gap-2.5 rounded-xl border border-app-border/70 bg-app-surface p-2.5"
                  >
                    <View className="h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-border bg-app-raised">
                      <Text className="text-sm font-black text-app-muted">
                        {index + 2}
                      </Text>
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-extrabold text-app-text"
                      >
                        {member.name}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          copiedEntry === member.id
                            ? `${member.name}'s BGMI UID copied`
                            : `Copy ${member.name}'s BGMI UID`
                        }
                        className="mt-1 flex-row items-center gap-1.5 self-start active:opacity-70"
                        hitSlop={6}
                        onPress={() => void copyTeamUid(member.uid, member.id)}
                      >
                        <Text
                          numberOfLines={1}
                          selectable
                          className="text-xs font-medium text-app-muted"
                        >
                          UID · {member.uid}
                        </Text>
                        {copiedEntry === member.id ? (
                          <View className="flex-row items-center gap-0.5 rounded bg-app-green/15 px-1.5 py-0.5">
                            <AppIcon name="check" size={11} tone="green" />
                            <Text className="text-[9px] font-black uppercase tracking-wide text-app-green">
                              Copied
                            </Text>
                          </View>
                        ) : (
                          <AppIcon name="content-copy" size={13} tone="muted" />
                        )}
                      </Pressable>
                    </View>
                    <View className="flex-row items-center gap-1.5">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${member.name}`}
                        accessibilityState={{
                          disabled: memberFormOpen || selfEditing,
                        }}
                        className={`h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-border bg-app-raised ${
                          memberFormOpen || selfEditing
                            ? "opacity-40"
                            : "active:opacity-75"
                        }`}
                        disabled={memberFormOpen || selfEditing}
                        hitSlop={2}
                        onPress={() => openMemberForEdit(member)}
                      >
                        <AppIcon name="pencil-outline" size={16} tone="muted" />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${member.name}`}
                        accessibilityState={{
                          disabled: memberFormOpen || selfEditing || deleting,
                        }}
                        className={`h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-red/25 bg-app-red/10 ${
                          memberFormOpen || selfEditing || deleting
                            ? "opacity-40"
                            : "active:opacity-70"
                        }`}
                        disabled={memberFormOpen || selfEditing || deleting}
                        hitSlop={2}
                        onPress={() => confirmRemoveMember(member)}
                      >
                        {deleting ? (
                          <ActivityIndicator
                            size="small"
                            color={resolvedDangerColor}
                          />
                        ) : (
                          <AppIcon name="delete-outline" size={16} tone="red" />
                        )}
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          {/* Interactive open-slot CTA */}
          {canAddTeammate && showRosterContents ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add teammate (${openSlots} ${openSlots === 1 ? "slot" : "slots"} open)`}
              className={`flex-row items-center gap-3 rounded-xl border border-dashed border-app-accent/40 bg-app-accent-soft/60 px-3 py-2.5 active:opacity-80 ${
                members.length > 0 ? "mt-2" : ""
              }`}
              onPress={openNewMemberForm}
            >
              <View className="h-9 w-9 items-center justify-center rounded-lg border border-app-accent/35 bg-app-accent/15">
                <AppIcon name="account-plus-outline" size={18} tone="accent" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-sm font-extrabold text-app-text">
                  Add teammate
                </Text>
                <Text className="text-[11px] font-medium text-app-muted">
                  {openSlots} {openSlots === 1 ? "slot" : "slots"} remaining for
                  a full squad
                </Text>
              </View>
              <AppIcon name="plus" size={18} tone="accent" />
            </Pressable>
          ) : null}

          {memberError && !memberFormOpen ? (
            <Text className="mt-2.5 text-xs leading-4 text-app-red">
              {memberError}
            </Text>
          ) : null}
          {invitationError && !memberFormOpen ? (
            <Text className="mt-2.5 text-xs leading-4 text-app-red">
              {invitationError}
            </Text>
          ) : null}
          {copyError ? (
            <Text className="mt-2.5 text-xs leading-4 text-app-red">
              {copyError}
            </Text>
          ) : null}
        </View>
      </Card>

      {/* ── SETTINGS / APPEARANCE ── */}
      <SectionTitle title="Settings" />
      <Card className="border-app-border/80 p-3.5">
        <View className="mb-3 flex-row items-center justify-between gap-3">
          <View className="flex-row items-center gap-2.5">
            <View className="h-9 w-9 items-center justify-center rounded-xl border border-app-border bg-app-surface">
              <AppIcon name="palette-outline" size={18} tone="muted" />
            </View>
            <View>
              <Text className="text-sm font-extrabold text-app-text">
                Appearance
              </Text>
              <Text className="text-[11px] text-app-muted">
                Choose your app theme
              </Text>
            </View>
          </View>
          {themeSaving ? (
            <ActivityIndicator size="small" color={resolvedAccentColor} />
          ) : null}
        </View>

        <View className="flex-row gap-1 rounded-xl border border-app-border/80 bg-app-raised p-1">
          {themeOptions.map((option) => {
            const selected = theme === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{
                  checked: selected,
                  disabled: !preferencesReady || themeSaving,
                }}
                className={`min-h-10 min-w-0 flex-1 flex-row items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 ${
                  selected ? "bg-app-accent" : "bg-transparent"
                } ${!preferencesReady || themeSaving ? "opacity-60" : "active:opacity-75"}`}
                disabled={!preferencesReady || themeSaving}
                onPress={() => void chooseTheme(option.value)}
              >
                <AppIcon
                  name={option.icon}
                  size={15}
                  tone={selected ? "bg" : "muted"}
                />
                <Text
                  className={`text-xs font-extrabold ${
                    selected ? "text-app-accent-foreground" : "text-app-text"
                  }`}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {preferenceError ? (
          <Text className="mt-2.5 text-xs leading-4 text-app-red">
            {preferenceError}
          </Text>
        ) : null}
        {themeError ? (
          <Text className="mt-2.5 text-xs leading-4 text-app-red">
            {themeError}
          </Text>
        ) : null}
      </Card>

      {/* ── SIGN OUT ── */}
      <View className="mt-6">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: signingOut }}
          className={`min-h-12 flex-row items-center justify-center gap-2 rounded-2xl border border-app-red/30 bg-app-red/10 px-4 ${
            signingOut ? "opacity-60" : "active:bg-app-red/20"
          }`}
          disabled={signingOut}
          onPress={() => void onSignOut()}
        >
          {signingOut ? (
            <ActivityIndicator size="small" color={resolvedDangerColor} />
          ) : (
            <AppIcon name="logout" size={17} tone="red" />
          )}
          <Text className="text-sm font-extrabold tracking-wide text-app-red">
            {signingOut ? "Signing out…" : "Sign out"}
          </Text>
        </Pressable>

        {signOutError ? (
          <View className="mt-2.5 flex-row items-start gap-2 rounded-xl border border-app-red/25 bg-app-red/10 p-3">
            <AppIcon name="alert-circle-outline" size={16} tone="red" />
            <Text className="flex-1 text-xs leading-4 text-app-red">
              {signOutError}
            </Text>
          </View>
        ) : notice ? (
          <View className="mt-2.5 flex-row items-start gap-2 rounded-xl border border-app-accent/25 bg-app-accent-soft p-3">
            <AppIcon name="information-outline" size={16} tone="accent" />
            <Text className="flex-1 text-xs leading-4 text-app-text">
              {notice}
            </Text>
          </View>
        ) : null}
      </View>
    </>
  );
}
