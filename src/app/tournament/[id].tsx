import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';
import { AppIcon, Button, Card, Eyebrow, IconButton, Page, SectionTitle, StatusPill } from '../../components/ui';
import { formatRupees, formatTournamentDate } from '../../lib/format';
import { getTournamentStatus } from '../../lib/tournament-phase';
import { readTeamCache, writeTeamCache } from '../../lib/team-cache';
import { useAuth } from '../../state/auth-state';
import { useApp } from '../../state/app-state';
import type { TournamentRosterInput } from '../../types';

type SavedTeammate = {
  id: string;
  name: string;
  uid: string;
  createdAt: string;
};

type TeamOption = Pick<SavedTeammate, 'id' | 'name' | 'uid'> & {
  source: 'saved' | 'draft' | 'registered';
  canSelect: boolean;
  hasDuplicateUid: boolean;
};

type PlayerGameProfile = {
  bgmiName: string | null;
  bgmiUid: string | null;
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function ordinal(value: number) {
  const suffix = value % 100 >= 11 && value % 100 <= 13
    ? 'th'
    : value % 10 === 1
      ? 'st'
      : value % 10 === 2
        ? 'nd'
        : value % 10 === 3
          ? 'rd'
          : 'th';
  return `${value}${suffix}`;
}

function formatShortDeadline(value: string | null) {
  if (!value) return 'registration close';
  return new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function TournamentDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const {
    balance,
    tournaments,
    joinedTournamentIds,
    pendingPaymentTournamentIds,
    websiteSeededPendingPaymentTournamentIds,
    paidTournamentIds,
    registrationRosters,
    joinTournament,
    cancelTournamentRegistration,
    updateTournamentRoster,
    payTournament,
    now,
  } = useApp();
  const { request, user } = useAuth();
  const purple = useCSSVariable('--color-app-purple');
  const cyan = useCSSVariable('--color-app-cyan');
  const orange = useCSSVariable('--color-app-orange');
  const green = useCSSVariable('--color-app-green');
  const disabledForeground = useCSSVariable('--color-app-muted');
  const squadGreen = useCSSVariable('--color-squad-selected-check');
  const squadMuted = useCSSVariable('--color-squad-muted');
  const squadPurple = useCSSVariable('--color-squad-empty-icon');
  const squadTrash = useCSSVariable('--color-squad-trash-icon');
  const [message, setMessage] = useState('');
  const [joining, setJoining] = useState(false);
  const [cancelingRegistration, setCancelingRegistration] = useState(false);
  const [cancelConfirmationOpen, setCancelConfirmationOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [registrationSheetOpen, setRegistrationSheetOpen] = useState(false);
  const [savedTeammates, setSavedTeammates] = useState<SavedTeammate[]>([]);
  const [draftTeammates, setDraftTeammates] = useState<Omit<SavedTeammate, 'createdAt'>[]>([]);
  const [removedTeamOptionIds, setRemovedTeamOptionIds] = useState<string[]>([]);
  const [playerGameProfile, setPlayerGameProfile] = useState<PlayerGameProfile | null>(null);
  const [selectedTeammateUids, setSelectedTeammateUids] = useState<string[]>([]);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberUid, setNewMemberUid] = useState('');
  const [newMemberError, setNewMemberError] = useState('');
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamLoadError, setTeamLoadError] = useState('');
  const [teamLoadNotice, setTeamLoadNotice] = useState('');
  const [rosterActionError, setRosterActionError] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const tournament = tournaments.find((item) => item.id === id);

  if (!tournament) {
    return (
      <Page>
        <Card className="items-center p-8">
          <Text className="text-lg font-extrabold text-app-text">Tournament not found</Text>
          <Button className="mt-5" label="Back to explore" onPress={() => router.replace('/')} />
        </Card>
      </Page>
    );
  }

  const joined = joinedTournamentIds.includes(tournament.id);
  const tournamentStatus = getTournamentStatus(tournament, now);
  const paymentPending = pendingPaymentTournamentIds.includes(tournament.id);
  const paymentComplete = paidTournamentIds.includes(tournament.id);
  const scheduled = tournament.registrationStartsAt !== null;
  const maxSlots = tournament.format === 'Squad' ? 4 : tournament.format === 'Duo' ? 2 : 1;
  const accentColors = {
    purple: typeof purple === 'string' ? purple : '#a78bfa',
    cyan: typeof cyan === 'string' ? cyan : '#65dce8',
    orange: typeof orange === 'string' ? orange : '#ffb36b',
    green: typeof green === 'string' ? green : '#68d391',
  };
  const accent = accentColors[tournament.accent];
  const canJoin = tournamentStatus === 'Registration open' && !joined;
  const websiteSeededPayment = websiteSeededPendingPaymentTournamentIds.includes(tournament.id);
  const canPay =
    joined &&
    paymentPending &&
    (tournamentStatus === 'Payment open' ||
      (websiteSeededPayment && tournamentStatus === 'Registration open'));
  const canCancelRegistration =
    joined && !paymentComplete && !['Live', 'Completed', 'Cancelled'].includes(tournamentStatus);
  const scheduleRows: { label: string; value: string | null }[] = [
    { label: 'Registration opens', value: tournament.registrationStartsAt },
    { label: 'Registration closes', value: tournament.registrationEndsAt },
    { label: 'Payment opens', value: tournament.paymentStartsAt },
    { label: 'Payment closes', value: tournament.paymentEndsAt },
    { label: 'Tournament goes live', value: tournament.liveAt },
  ];

  const openRegistrationSheet = async () => {
    setRegistrationSheetOpen(true);
    setTeamLoading(true);
    setTeamLoadError('');
    setTeamLoadNotice('');
    setRosterActionError('');

    const applyTeamData = (members: SavedTeammate[], profile: PlayerGameProfile | null) => {
      setSavedTeammates(members);
      setDraftTeammates([]);
      setRemovedTeamOptionIds([]);
      setAddMemberOpen(false);
      setNewMemberName('');
      setNewMemberUid('');
      setNewMemberError('');
      setPlayerGameProfile(profile);
      const savedRosterUids = (registrationRosters[tournament.id] ?? [])
        .filter((member) => !member.isCaptain)
        .map((member) => member.uid);
      setSelectedTeammateUids(
        savedRosterUids.length === 3 ? savedRosterUids : members.slice(0, 3).map((member) => member.uid),
      );
    };

    try {
      let members: SavedTeammate[];
      let profile: PlayerGameProfile;
      try {
        [members, profile] = await Promise.all([
          request<SavedTeammate[]>('/api/player/team-members'),
          request<PlayerGameProfile>('/api/player/team-profile'),
        ]);
      } catch (serverError) {
        if (!user?.id) {
          setTeamLoadError(errorMessage(serverError, 'Your saved team could not be loaded.'));
          return;
        }
        try {
          const cached = await readTeamCache(user.id);
          if (!cached) {
            setTeamLoadError(errorMessage(serverError, 'Your saved team could not be loaded.'));
            return;
          }
          applyTeamData(cached.members, cached.profile);
          setTeamLoadNotice('Couldn’t reach the server. Showing your last saved team from this device.');
        } catch (cacheError) {
          setTeamLoadError(
            `${errorMessage(serverError, 'The server could not load your team.')} Saved team cache unavailable: ${errorMessage(cacheError, 'Device storage could not be read.')}`,
          );
        }
        return;
      }

      applyTeamData(members, profile);
      if (user?.id) {
        try {
          await writeTeamCache(user.id, { version: 1, members, profile });
        } catch (error) {
          setTeamLoadNotice(
            `Team loaded from the server, but the device cache could not be refreshed: ${errorMessage(error, 'Device storage unavailable.')}`,
          );
        }
      }
    } finally {
      setTeamLoading(false);
    }
  };

  const savedRoster = registrationRosters[tournament.id] ?? [];
  const registeredCaptain = savedRoster.find((member) => member.isCaptain);
  const captainName = playerGameProfile?.bgmiName ?? registeredCaptain?.name ?? '';
  const captainUid = playerGameProfile?.bgmiUid ?? registeredCaptain?.uid ?? '';
  const savedTeammateUids = new Set(savedTeammates.map((member) => member.uid));
  const teammateSources: Omit<TeamOption, 'canSelect' | 'hasDuplicateUid'>[] = [
    ...savedTeammates.map((member) => ({ ...member, source: 'saved' as const })),
    ...savedRoster
      .filter((member) => !member.isCaptain && !savedTeammateUids.has(member.uid))
      .map((member) => ({
        id: `registered-${member.uid}`,
        name: member.name,
        uid: member.uid,
        source: 'registered' as const,
      })),
    ...draftTeammates.map((member) => ({ ...member, source: 'draft' as const })),
  ];
  const visibleTeammateSources = teammateSources.filter(
    (member) => !removedTeamOptionIds.includes(member.id),
  );
  const uidCounts = new Map<string, number>();
  if (captainUid) uidCounts.set(captainUid, 1);
  for (const member of visibleTeammateSources) {
    uidCounts.set(member.uid, (uidCounts.get(member.uid) ?? 0) + 1);
  }
  const teamOptions: TeamOption[] = visibleTeammateSources.map((member) => {
    const hasDuplicateUid = (uidCounts.get(member.uid) ?? 0) > 1;
    return {
      ...member,
      hasDuplicateUid,
      canSelect: Boolean(member.uid) && !hasDuplicateUid,
    };
  });
  const selectableTeamOptions = teamOptions.filter((member) => member.canSelect);
  const selectedTeammates = selectableTeamOptions.filter((member) =>
    selectedTeammateUids.includes(member.uid),
  );
  const hasCaptainIdentity = Boolean(captainName && captainUid);
  const selectedCount = (hasCaptainIdentity ? 1 : 0) + selectedTeammates.length;
  const selectedRoster: TournamentRosterInput | null =
    hasCaptainIdentity && selectedTeammates.length === 3
      ? {
          captain: { name: captainName, uid: captainUid },
          teammates: selectedTeammates.map(({ name, uid }) => ({ name, uid })),
        }
      : null;
  const selectedTeamMatchesSavedTeam =
    selectedRoster !== null &&
    savedTeammates.length === selectedRoster.teammates.length &&
    selectedRoster.teammates.every((teammate) =>
      savedTeammates.some((saved) => saved.name === teammate.name && saved.uid === teammate.uid),
    );
  const hasSavedRoster = savedRoster.length === 4;
  const canEditRoster = joined && tournament.format === 'Squad' && tournamentStatus === 'Registration open';

  const submitSquadRegistration = async (
    roster: TournamentRosterInput | null,
    saveTeam = false,
  ) => {
    setJoining(true);
    setRosterActionError('');
    try {
      if (joined) {
        if (!roster) {
          setRegistrationSheetOpen(false);
          return;
        }
        await updateTournamentRoster(tournament.id, roster);
        setMessage('Squad roster saved.');
      } else {
        const result = await joinTournament(
          tournament.id,
          roster ?? undefined,
          { saveTeam },
        );
        if (result.status !== 'joined') {
          setRosterActionError(
            result.status === 'already-joined'
              ? 'You already have a registration for this tournament.'
              : result.status === 'insufficient-balance'
                ? 'Not enough balance to register for this tournament.'
                : 'Registration is closed or all slots are full.',
          );
          return;
        }
        if (saveTeam && result.teamMembers && user?.id && playerGameProfile) {
          try {
            await writeTeamCache(user.id, {
              version: 1,
              members: result.teamMembers,
              profile: playerGameProfile,
            });
          } catch (error) {
            setTeamLoadNotice(
              `Registration succeeded, but your device team cache could not be refreshed: ${errorMessage(error, 'Device storage unavailable.')}`,
            );
          }
        }
        if (saveTeam && !result.teamMembers) {
          setTeamLoadNotice(
            'Registration succeeded, but the server did not confirm saving the updated team. Update the backend and try saving the team again.',
          );
        }
        const successMessage = saveTeam
          ? !result.teamMembers
            ? 'Squad registered, but the updated team was not confirmed as saved.'
            : scheduled
              ? 'Squad saved and team updated. Pay during the payment window.'
              : 'Squad registered and team updated.'
          : roster
            ? scheduled
              ? 'Squad saved. Pay during the payment window.'
              : 'Squad registered.'
            : 'Your spot is saved. Add your squad while registration is open.';
        setMessage(successMessage);
      }
      setMessageIsError(false);
      setRegistrationSheetOpen(false);
    } catch (error) {
      setRosterActionError(error instanceof Error ? error.message : 'The registration could not be saved.');
    } finally {
      setJoining(false);
    }
  };

  const confirmSquadRegistration = (roster: TournamentRosterInput | null) => {
    if (!roster || joined || selectedTeamMatchesSavedTeam) {
      void submitSquadRegistration(roster);
      return;
    }
    Alert.alert(
      'Save updated team?',
      'Save these teammates to your Profile and register with this squad? Choose Cancel to register this squad without changing your saved Profile team.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => void submitSquadRegistration(roster),
        },
        {
          text: 'Save',
          onPress: () => void submitSquadRegistration(roster, true),
        },
      ],
      { cancelable: false },
    );
  };

  const confirmRemoveTeamOption = (member: TeamOption) => {
    Alert.alert(
      'Remove teammate?',
      `Remove ${member.name} from this squad selection?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeTeamOption(member),
        },
      ],
      { cancelable: true },
    );
  };

  const removeTeamOption = (member: TeamOption) => {
    setRemovedTeamOptionIds((current) => [...current, member.id]);
    setSelectedTeammateUids((current) => current.filter((uid) => uid !== member.uid));
  };

  const addDraftTeammate = () => {
    const name = newMemberName.trim();
    const uid = newMemberUid.trim();
    if (name.length < 2 || name.length > 60) {
      setNewMemberError('Name must be between 2 and 60 characters.');
      return;
    }
    if (uid.length < 1 || uid.length > 100) {
      setNewMemberError('UID must be between 1 and 100 characters.');
      return;
    }
    if (teamOptions.length >= 3) {
      setNewMemberError('Remove a teammate from this squad before adding another.');
      return;
    }
    const id = `draft-${Date.now()}-${draftTeammates.length}`;
    setDraftTeammates((current) => [...current, { id, name, uid }]);
    if (
      uid !== captainUid &&
      !teamOptions.some((member) => member.uid === uid) &&
      selectedTeammates.length < 3
    ) {
      setSelectedTeammateUids((current) => [
        ...teamOptions
          .filter((member) => member.canSelect && current.includes(member.uid))
          .map((member) => member.uid),
        uid,
      ]);
    }
    setNewMemberName('');
    setNewMemberUid('');
    setNewMemberError('');
    setAddMemberOpen(false);
  };

  const onJoin = async () => {
    setJoining(true);
    try {
      const result = await joinTournament(tournament.id);
      setMessageIsError(result.status !== 'joined');
      if (result.status === 'joined') {
        setMessage(scheduled ? 'Your registration is saved. Pay during the payment window.' : 'Spot claimed.');
      } else if (result.status === 'already-joined') {
        setMessage('You already have a spot in this tournament.');
      } else if (result.status === 'insufficient-balance') {
        setMessage('Not enough balance to join this tournament.');
      } else {
        setMessage('Registration is closed or all slots are full.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Registration could not be completed.');
      setMessageIsError(true);
    } finally {
      setJoining(false);
    }
  };

  const onCancelRegistration = async () => {
    setCancelingRegistration(true);
    try {
      await cancelTournamentRegistration(tournament.id);
      setMessage('Your unpaid registration was cancelled. The player slot is available again.');
      setMessageIsError(false);
      setCancelConfirmationOpen(false);
    } catch (error) {
      setMessage(errorMessage(error, 'Registration could not be cancelled.'));
      setMessageIsError(true);
      setCancelConfirmationOpen(false);
    } finally {
      setCancelingRegistration(false);
    }
  };

  return (
    <Page>
      <View className="mb-5 flex-row items-center justify-between">
        <IconButton label="Go back" onPress={() => router.back()}>
          <AppIcon name="arrow-left" size={21} tone="text" />
        </IconButton>
        <View className="flex-row items-center gap-2">
          <AppIcon name="share-variant-outline" size={18} tone="muted" />
          <Text className="text-xs font-bold text-app-muted">Tournament details</Text>
        </View>
      </View>

      <Card className="mb-5 min-h-56 overflow-hidden border-app-border">
        <View className="absolute -right-6 -top-10 h-44 w-44 rounded-full border-[26px] border-app-border/50" />
        <View className="absolute bottom-5 right-6 h-24 w-24 items-center justify-center rounded-[30px] border border-app-border bg-app-raised">
          <AppIcon name="trophy-award" size={42} color={accent} />
        </View>
        <View className="p-6">
          <StatusPill
            label={tournamentStatus}
            tone={tournamentStatus === 'Live' ? 'red' : tournamentStatus === 'Completed' ? 'green' : 'accent'}
          />
          <Text className="mt-5 text-xs font-extrabold uppercase tracking-[2px]" style={{ color: accent }}>
            {tournament.game} · {tournament.format}
          </Text>
          <Text className="mt-2 max-w-[75%] text-3xl font-black tracking-tight text-app-text">
            {tournament.title}
          </Text>
          <Text className="mt-3 text-sm text-app-muted">
            {tournament.liveAt ? formatTournamentDate(tournament.liveAt) : tournament.startsAt}
          </Text>
        </View>
      </Card>

      <View className="mb-2 flex-row gap-3">
        <Card className="flex-1 p-4">
          <Eyebrow>PRIZE POOL</Eyebrow>
          <Text className="mt-2 text-2xl font-black text-app-accent">{formatRupees(tournament.prizePool)}</Text>
        </Card>
        <Card className="flex-1 p-4">
          <Eyebrow>ENTRY FEE</Eyebrow>
          <Text className="mt-2 text-2xl font-black text-app-text">
            {tournament.entryFee ? formatRupees(tournament.entryFee) : 'Free'}
          </Text>
        </Card>
      </View>
      <Card className="mb-5 flex-row items-center justify-between p-4">
        <View className="flex-row items-center gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-app-cyan/15">
            <AppIcon name="account-group-outline" size={20} tone="cyan" />
          </View>
          <View>
            <Text className="text-sm font-extrabold text-app-text">Player slots</Text>
            <Text className="mt-1 text-xs text-app-muted">Registration closes when full</Text>
          </View>
        </View>
        <Text className="text-base font-black text-app-text">
          {tournament.registered}<Text className="text-app-muted">/{tournament.capacity}</Text>
        </Text>
      </Card>

      {scheduled ? (
        <>
          <SectionTitle title="Tournament schedule · IST" />
          <Card className="mb-5 p-4">
            {scheduleRows.map(({ label, value }) => (
              <View
                key={label}
                className="flex-row items-start justify-between gap-3 border-b border-app-hairline py-2 last:border-b-0"
              >
                <Text className="flex-1 text-xs font-semibold text-app-muted">{label}</Text>
                <Text className="text-right text-xs font-bold text-app-text">
                  {formatTournamentDate(value)}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle title="Tournament rules" />
      <Card className="mb-5 p-5">
        <View className="flex-row gap-3">
          <AppIcon name="clipboard-check-outline" size={19} tone="accent" />
          <Text className="flex-1 text-sm leading-6 text-app-muted">{tournament.rules}</Text>
        </View>
      </Card>

      {tournament.status === 'Completed' ? (
        <Card className="mb-5 flex-row items-center gap-3 p-5">
          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-app-green/15">
            <AppIcon name="medal-outline" size={22} tone="green" />
          </View>
          <View className="flex-1">
            <Eyebrow>FINAL RESULT</Eyebrow>
            <Text className="mt-1 text-base font-extrabold text-app-text">{tournament.winner ?? 'Results posted'}</Text>
          </View>
          <StatusPill label={tournament.prizeAwarded ? 'Prize credited' : 'Prize pending'} tone="green" />
        </Card>
      ) : null}

      {message ? (
        <View
          className={`mb-4 rounded-2xl border p-4 ${
            messageIsError ? 'border-app-red/20 bg-app-red/10' : 'border-app-green/30 bg-app-green/10'
          }`}
        >
          <Text className={`text-sm font-semibold ${messageIsError ? 'text-app-red' : 'text-app-green'}`}>
            {message}
          </Text>
        </View>
      ) : null}

      {joined && canPay ? (
        <Button
          icon={<AppIcon name="wallet-outline" size={18} tone="background" />}
          label={`Pay entry fee · ${formatRupees(tournament.entryFee)}`}
          onPress={() => {
            setPaymentError('');
            setPaymentOpen(true);
          }}
        />
      ) : joined ? (
        <Button
          disabled
          icon={<AppIcon name="check-circle" size={18} tone="muted" />}
          label={
            tournamentStatus === 'Completed'
              ? 'You played this tournament'
              : tournamentStatus === 'Cancelled'
                ? 'Tournament cancelled'
                : paymentPending
                ? `Registered · payment ${tournamentStatus === 'Payment closed' ? 'closed' : 'opens later'}`
                : paymentComplete
                  ? 'Registered · payment complete'
                  : 'You’re registered'
          }
        />
      ) : (
        <Button
          disabled={!canJoin || joining}
          icon={<AppIcon name="lightning-bolt" size={18} tone={!canJoin || joining ? 'muted' : 'background'} />}
          label={
            joining
              ? 'Registering…'
              : canJoin
                ? scheduled
                  ? 'Register · pay later'
                  : tournament.entryFee
                  ? `Join · ${formatRupees(tournament.entryFee)}`
                  : 'Join for free'
                : tournamentStatus
          }
          onPress={() =>
            tournament.format === 'Squad' ? void openRegistrationSheet() : void onJoin()
          }
        />
      )}
      {canCancelRegistration ? (
        <Button
          className="mt-3"
          disabled={cancelingRegistration || joining}
          icon={<AppIcon name="close-circle-outline" size={18} tone="red" />}
          label={cancelingRegistration ? 'Cancelling registration…' : 'Cancel registration'}
          onPress={() => setCancelConfirmationOpen(true)}
          variant="danger"
        />
      ) : null}
      {canEditRoster ? (
        <Button
          className="mt-3"
          icon={<AppIcon name={hasSavedRoster ? 'account-edit-outline' : 'account-multiple-plus-outline'} size={18} tone="text" />}
          label={hasSavedRoster ? 'Edit squad roster' : 'Add squad roster'}
          onPress={() => void openRegistrationSheet()}
          variant="secondary"
        />
      ) : null}
      {joined && paymentPending && !canPay ? (
        <Text className="mt-2 text-center text-xs text-app-muted">
          {tournamentStatus === 'Cancelled'
            ? 'The tournament was cancelled. No pending payment was taken.'
            : tournamentStatus === 'Payment closed' || tournamentStatus === 'Live'
            ? 'The payment window is closed. Contact the organizer if it needs to be reopened.'
            : 'Entry payment is due during the payment window. Your slot remains reserved.'}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="link"
        className="mt-4 items-center py-2"
        onPress={() => router.replace('/(tabs)/wallet')}
      >
        <Text className="text-xs font-bold text-app-muted">View wallet activity</Text>
      </Pressable>

      <Modal
        animationType="slide"
        onRequestClose={() => {
          if (!paying) setPaymentOpen(false);
        }}
        transparent
        visible={paymentOpen}
      >
        <View className="flex-1 justify-end bg-black/70">
          <View className="rounded-t-[28px] border border-app-border bg-app-panel px-5 pb-8 pt-5">
            <View className="mb-5 flex-row items-center justify-between">
              <View>
                <Eyebrow>TOURNAMENT PAYMENT</Eyebrow>
                <Text className="mt-1 text-xl font-black text-app-text">Confirm entry fee</Text>
              </View>
              <IconButton
                label="Close payment dialog"
                disabled={paying}
                onPress={() => setPaymentOpen(false)}
              >
                <AppIcon name="close" size={20} tone="text" />
              </IconButton>
            </View>
            <View className="mb-4 rounded-2xl border border-app-border bg-app-bg p-4">
              <View className="flex-row justify-between">
                <Text className="text-sm text-app-muted">Entry fee</Text>
                <Text className="text-sm font-extrabold text-app-text">{formatRupees(tournament.entryFee)}</Text>
              </View>
              <View className="mt-3 flex-row justify-between">
                <Text className="text-sm text-app-muted">Wallet balance</Text>
                <Text className="text-sm font-extrabold text-app-text">{formatRupees(balance)}</Text>
              </View>
              <View className="mt-3 border-t border-app-hairline pt-3">
                <Text className="text-xs leading-5 text-app-muted">
                  {websiteSeededPayment && tournamentStatus === 'Registration open'
                    ? 'Your website registration created this individual entry. Payment is available during the registration window and is deducted once after server confirmation.'
                    : 'Payment is available only in the scheduled payment window. The fee is deducted once after the server confirms payment.'}
                </Text>
              </View>
            </View>
            {paymentError ? (
              <Text accessibilityLiveRegion="polite" className="mb-3 text-sm font-semibold text-app-red">
                {paymentError}
              </Text>
            ) : null}
            <Button
              disabled={paying}
              icon={
                paying ? (
                  <ActivityIndicator
                    color={typeof disabledForeground === 'string' ? disabledForeground : '#94a3b8'}
                  />
                ) : (
                  <AppIcon name="wallet-outline" size={18} tone="background" />
                )
              }
              label={paying ? 'Processing payment…' : `Pay ${formatRupees(tournament.entryFee)}`}
              onPress={() => {
                if (paying) return;
                setPaying(true);
                setPaymentError('');
                void payTournament(tournament.id)
                  .then(() => {
                    setPaymentOpen(false);
                    setMessage('Payment successful. Your tournament entry is confirmed.');
                    setMessageIsError(false);
                  })
                  .catch((error: unknown) => {
                    setPaymentError(
                      error instanceof Error ? error.message : 'Payment could not be completed. Try again.',
                    );
                  })
                  .finally(() => setPaying(false));
              }}
            />
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => {
          if (!joining) setRegistrationSheetOpen(false);
        }}
        transparent
        visible={registrationSheetOpen}
      >
        <View className="flex-1 justify-end bg-black/60">
          <View
            className="max-h-[92%] w-full rounded-t-[28px] border-t border-squad-divider bg-squad-sheet"
            style={{
              paddingBottom: Math.max(insets.bottom, 16),
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: -5 },
              shadowOpacity: 0.2,
              shadowRadius: 16,
              elevation: 20,
            }}
          >
            <View className="items-center pb-2 pt-3">
              <View className="h-1 w-10 rounded-full bg-squad-divider" />
            </View>

            {teamLoading ? (
              <View className="items-center px-6 py-12">
                <ActivityIndicator color={typeof purple === 'string' ? purple : '#a78bfa'} />
                <Text className="mt-3 text-sm font-semibold text-app-muted">Loading your saved team…</Text>
              </View>
            ) : teamLoadError ? (
              <View className="px-5 pb-2 pt-3">
                <View className="mb-5 flex-row items-start justify-between">
                  <View className="flex-1">
                    <Eyebrow>TEAM REGISTRATION</Eyebrow>
                    <Text className="mt-1 text-xl font-black text-app-text">Couldn’t load your team</Text>
                  </View>
                  <IconButton
                    label="Close squad registration"
                    disabled={joining}
                    onPress={() => setRegistrationSheetOpen(false)}
                  >
                    <AppIcon name="close" size={20} tone="text" />
                  </IconButton>
                </View>
                <Text accessibilityLiveRegion="polite" className="mb-4 text-sm leading-5 text-app-red">
                  {teamLoadError}
                </Text>
                <Button label="Try again" onPress={() => void openRegistrationSheet()} />
                {!joined ? (
                  <Button
                    className="mt-3"
                    disabled={joining}
                    label={joining ? 'Registering…' : 'Register'}
                    onPress={() => void submitSquadRegistration(null)}
                    variant="secondary"
                  />
                ) : null}
              </View>
            ) : !hasCaptainIdentity ? (
              <View className="px-5 pb-1 pt-3">
                <View className="mb-5 flex-row items-center justify-between">
                  <View>
                    <Eyebrow>BGMI · SQUAD</Eyebrow>
                    <Text className="mt-1 text-xl font-black text-app-text">No Team Added</Text>
                  </View>
                  <IconButton
                    label="Close squad registration"
                    disabled={joining}
                    onPress={() => setRegistrationSheetOpen(false)}
                  >
                    <AppIcon name="close" size={20} tone="text" />
                  </IconButton>
                </View>

                {teamLoadNotice ? (
                  <View className="mb-4 rounded-xl border border-app-orange/20 bg-app-orange/10 p-3">
                    <Text className="text-xs leading-4 text-app-orange">{teamLoadNotice}</Text>
                  </View>
                ) : null}
                <Card className="mb-5 flex-row items-center gap-3 rounded-[28px] border-app-border bg-app-raised p-4">
                  <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-app-purple/15">
                    <AppIcon name="account-multiple-plus-outline" size={22} tone="purple" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-extrabold text-app-text">Add your teammates</Text>
                    <Text className="mt-1 text-xs leading-4 text-app-muted">
                      {hasCaptainIdentity
                        ? `Save ${Math.max(0, 3 - selectableTeamOptions.length)} more teammate${3 - selectableTeamOptions.length === 1 ? '' : 's'} in Profile to complete your four-player squad.`
                        : 'Save your BGMI name, UID, and three teammates in Profile to complete your squad.'}
                    </Text>
                  </View>
                </Card>

                <Button
                  icon={<AppIcon name="account-group-outline" size={18} tone="background" />}
                  label="Add Your Team in App"
                  onPress={() => {
                    setRegistrationSheetOpen(false);
                    router.push('/(tabs)/profile');
                  }}
                />
                {!joined ? (
                  <Button
                    className="mt-3"
                    disabled={joining}
                    label={joining ? 'Registering…' : 'Register'}
                    onPress={() => void submitSquadRegistration(null)}
                    variant="secondary"
                  />
                ) : (
                  <Button
                    className="mt-3"
                    label="Not now"
                    onPress={() => setRegistrationSheetOpen(false)}
                    variant="secondary"
                  />
                )}
                {rosterActionError ? (
                  <Text accessibilityLiveRegion="polite" className="mt-3 text-center text-sm font-semibold text-app-red">
                    {rosterActionError}
                  </Text>
                ) : null}
                <Text className="mt-3 text-center text-[11px] leading-4 text-app-muted">
                  {tournament.registrationEndsAt
                    ? `You can add the roster before ${formatTournamentDate(tournament.registrationEndsAt)} IST.`
                    : 'You can add the roster while registration is open.'}
                </Text>
              </View>
            ) : (
              <View className="px-5 pb-1 pt-3">
                <View className="mb-4 flex-row items-center justify-between gap-3">
                  <View className="min-w-0 flex-1">
                    <Text className="text-[10px] font-extrabold uppercase tracking-[1.4px] text-squad-purple">
                      {tournament.game} · {tournament.format.toUpperCase()}
                    </Text>
                    <Text className="mt-1 text-xl font-black text-squad-text">Pick Squad</Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <View className="min-h-8 flex-row items-center gap-1.5 rounded-full border border-squad-ready-border bg-squad-ready-bg px-2.5">
                      <View className="h-1.5 w-1.5 rounded-full bg-squad-ready-text" />
                      <Text className="text-[10px] font-extrabold text-squad-ready-text">
                        {selectedCount} / {maxSlots} READY
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Close squad registration"
                      accessibilityState={{ disabled: joining }}
                      className="h-11 w-11 items-center justify-center rounded-full border border-squad-divider bg-squad-sheet active:opacity-70"
                      disabled={joining}
                      onPress={() => setRegistrationSheetOpen(false)}
                    >
                      <AppIcon name="close" size={19} tone="muted" />
                    </Pressable>
                  </View>
                </View>

                <View
                  accessibilityLabel={`${selectedCount} of ${maxSlots} squad members selected`}
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: maxSlots, now: selectedCount }}
                  className="mb-4 flex-row gap-1.5"
                >
                  {Array.from({ length: maxSlots }, (_, index) => (
                    <View
                      key={index}
                      className={`h-1.5 flex-1 rounded-full ${
                        index < selectedCount ? 'bg-squad-selected-check' : 'bg-squad-progress-empty'
                      }`}
                    />
                  ))}
                </View>

                {teamLoadNotice ? (
                  <View className="mb-3 rounded-xl border border-app-orange/20 bg-app-orange/10 p-3">
                    <Text className="text-xs leading-4 text-app-orange">{teamLoadNotice}</Text>
                  </View>
                ) : null}
                <View className="mb-3 flex-row items-center justify-between">
                  <Text className="text-[10px] font-extrabold uppercase tracking-[1px] text-squad-muted">
                    Squad members
                  </Text>
                  <Text className="text-[10px] font-medium text-squad-muted">
                    {teamOptions.length ? 'Tap a teammate to toggle selection' : ''}
                  </Text>
                </View>
                <View className="mb-2 min-h-12 flex-row items-center gap-2 rounded-xl border border-squad-captain-border bg-squad-captain-bg px-3 py-2.5">
                  <View className="min-w-0 flex-1">
                    <View className="flex-row items-center gap-1.5">
                      <Text numberOfLines={1} className="min-w-0 shrink text-sm font-bold text-squad-captain-text">
                        {captainName}
                      </Text>
                      <View className="rounded-md bg-squad-leader-bg px-1.5 py-0.5">
                        <Text className="text-[9px] font-extrabold tracking-wide text-squad-leader-text">
                          YOU · LEADER
                        </Text>
                      </View>
                    </View>
                    <Text className="mt-0.5 text-[11px] text-squad-muted">UID · {captainUid}</Text>
                  </View>
                  <AppIcon name="lock-outline" size={16} tone="muted" />
                  <AppIcon name="check-circle" size={19} color={typeof squadGreen === 'string' ? squadGreen : '#10b981'} />
                </View>

                <ScrollView
                  className="max-h-[42vh] shrink"
                  contentContainerClassName="gap-2 pb-1"
                  showsVerticalScrollIndicator
                >

                  {teamOptions.map((member) => {
                    const selected = member.canSelect && selectedTeammateUids.includes(member.uid);
                    return (
                      <View key={member.id} className="flex-row items-center gap-2">
                        <Pressable
                          accessibilityLabel={
                            member.canSelect
                              ? `${selected ? 'Remove' : 'Add'} ${member.name} to squad`
                              : `${member.name} has a duplicate UID`
                          }
                          accessibilityRole="button"
                          accessibilityState={{ disabled: !member.canSelect, selected }}
                          disabled={!member.canSelect}
                          className={`min-h-12 flex-1 flex-row items-center rounded-xl border px-3 py-2.5 ${
                            member.hasDuplicateUid
                              ? 'border-app-red/30 bg-app-red/5'
                              : selected
                                ? 'border-squad-selected-border bg-squad-selected-bg'
                                : 'border-squad-unselected-border bg-squad-unselected-bg'
                          } active:opacity-80`}
                          onPress={() => {
                            setSelectedTeammateUids((current) => {
                              const validSelectedUids = teamOptions
                                .filter((option) => option.canSelect && current.includes(option.uid))
                                .map((option) => option.uid);
                              return current.includes(member.uid)
                                ? validSelectedUids.filter((uid) => uid !== member.uid)
                                : validSelectedUids.length < 3
                                  ? [...validSelectedUids, member.uid]
                                  : validSelectedUids;
                            });
                          }}
                        >
                          <View className="min-w-0 flex-1">
                            <Text numberOfLines={1} className="text-sm font-bold text-squad-text">
                              {member.name}
                            </Text>
                            <Text className={`mt-0.5 text-[11px] ${
                              member.hasDuplicateUid ? 'text-app-red' : 'text-squad-muted'
                            }`}>
                              {member.hasDuplicateUid
                                ? `UID · ${member.uid} · Already in use · Duplicate UID`
                                : `UID · ${member.uid}`}
                            </Text>
                          </View>
                          <AppIcon
                            name={
                              member.hasDuplicateUid
                                ? 'alert-circle-outline'
                                : selected
                                  ? 'check-circle'
                                  : 'checkbox-blank-circle-outline'
                            }
                            size={19}
                            color={
                              member.hasDuplicateUid
                                ? undefined
                                : selected
                                  ? typeof squadGreen === 'string' ? squadGreen : '#10b981'
                                  : typeof squadMuted === 'string' ? squadMuted : '#64748b'
                            }
                            tone={member.hasDuplicateUid ? 'red' : 'muted'}
                          />
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${member.name} from this squad`}
                          accessibilityHint="Asks for confirmation before removing this teammate from the selection"
                          accessibilityState={{ disabled: joining }}
                          className="h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-squad-trash-border bg-squad-trash-bg active:opacity-70"
                          disabled={joining}
                          onPress={() => confirmRemoveTeamOption(member)}
                        >
                          <AppIcon
                            name="trash-can-outline"
                            size={18}
                            color={typeof squadTrash === 'string' ? squadTrash : '#dc2626'}
                          />
                        </Pressable>
                      </View>
                    );
                  })}
                  {selectedCount < maxSlots && addMemberOpen ? (
                    <View className="mt-1 rounded-xl border border-app-border bg-app-raised p-3">
                      <Text className="mb-2 text-sm font-extrabold text-app-text">New team member</Text>
                      <TextInput
                        accessibilityLabel="New teammate BGMI name"
                        autoCapitalize="words"
                        autoCorrect={false}
                        className="min-h-11 rounded-xl border border-app-border bg-app-bg px-3.5 text-sm font-medium text-app-text"
                        maxLength={60}
                        onChangeText={setNewMemberName}
                        placeholder="BGMI name"
                        placeholderTextColor={typeof disabledForeground === 'string' ? disabledForeground : '#94a3b8'}
                        value={newMemberName}
                      />
                      <TextInput
                        accessibilityLabel="New teammate BGMI UID"
                        autoCapitalize="none"
                        autoCorrect={false}
                        className="mt-2 min-h-11 rounded-xl border border-app-border bg-app-bg px-3.5 text-sm font-medium text-app-text"
                        maxLength={100}
                        onChangeText={setNewMemberUid}
                        placeholder="BGMI UID"
                        placeholderTextColor={typeof disabledForeground === 'string' ? disabledForeground : '#94a3b8'}
                        value={newMemberUid}
                      />
                      {newMemberError ? (
                        <Text accessibilityLiveRegion="polite" className="mt-2 text-xs text-app-red">
                          {newMemberError}
                        </Text>
                      ) : null}
                      <View className="mt-3 flex-row gap-2">
                        <Button
                          className="flex-1"
                          label="Add member"
                          onPress={addDraftTeammate}
                        />
                        <Button
                          className="flex-1"
                          label="Cancel"
                          onPress={() => {
                            setAddMemberOpen(false);
                            setNewMemberError('');
                          }}
                          variant="secondary"
                        />
                      </View>
                    </View>
                  ) : selectedCount < maxSlots ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        teamOptions.length === 0
                          ? 'Add your teammates'
                          : `Add ${ordinal(selectedCount + 1)} player`
                      }
                      className="min-h-12 flex-row items-center gap-2 rounded-xl border border-dashed border-squad-empty-border bg-squad-empty-bg px-3 active:opacity-80"
                      disabled={teamOptions.length >= 3}
                      onPress={() => {
                        setNewMemberError('');
                        setAddMemberOpen(true);
                      }}
                    >
                      <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-squad-empty-icon-bg">
                        <AppIcon
                          name="plus"
                          size={18}
                          color={typeof squadPurple === 'string' ? squadPurple : '#7c3aed'}
                        />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-xs font-extrabold text-squad-text">
                          {teamOptions.length === 0
                            ? 'Add your teammates'
                            : `Add ${ordinal(selectedCount + 1)} player`}
                        </Text>
                        <Text className="mt-0.5 text-[10px] text-squad-muted">
                          Optional now · add before {formatShortDeadline(tournament.registrationEndsAt)}
                        </Text>
                      </View>
                      <AppIcon
                        name="chevron-right"
                        size={18}
                        color={typeof squadMuted === 'string' ? squadMuted : '#64748b'}
                      />
                    </Pressable>
                  ) : null}
                </ScrollView>

                {selectedCount < maxSlots ? (
                  <View className="mt-2 flex-row items-center gap-1.5">
                    <AppIcon name="information-outline" size={13} color={typeof squadMuted === 'string' ? squadMuted : '#64748b'} />
                    <Text className="text-[10px] leading-4 text-squad-muted">
                      You can register now & add remaining {selectedCount === maxSlots - 1 ? 'player' : 'players'} later.
                    </Text>
                  </View>
                ) : null}

                {rosterActionError ? (
                  <Text accessibilityLiveRegion="polite" className="mt-3 text-sm font-semibold text-app-red">
                    {rosterActionError}
                  </Text>
                ) : null}

                <View className="mt-3 flex-row items-center gap-3 border-t border-squad-divider pt-3">
                  <View className="min-w-0 flex-1 flex-row items-center gap-2">
                    <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-squad-divider bg-app-raised">
                      <AppIcon name="wallet-outline" size={17} color={typeof squadMuted === 'string' ? squadMuted : '#64748b'} />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-xs font-bold text-squad-text">
                        {scheduled && tournament.entryFee
                          ? `Pay ${formatRupees(tournament.entryFee)} later`
                          : !tournament.entryFee
                            ? 'Free entry'
                            : 'Pay on register'}
                      </Text>
                      <Text className="mt-0.5 text-[10px] text-squad-muted">
                        {scheduled && tournament.entryFee
                          ? 'No charge now'
                          : tournament.entryFee
                            ? formatRupees(tournament.entryFee)
                            : 'Confirm spot now'}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={joining ? 'Saving squad' : joined ? 'Save squad' : 'Register'}
                    accessibilityState={{
                      disabled: joining || (joined && !selectedRoster),
                    }}
                    className={`min-h-12 min-w-[132px] flex-row items-center justify-between rounded-xl px-4 ${
                      joining || (joined && !selectedRoster)
                        ? 'bg-app-raised'
                        : 'bg-squad-cta-bg active:opacity-80'
                    }`}
                    disabled={joining || (joined && !selectedRoster)}
                    onPress={() => confirmSquadRegistration(selectedRoster)}
                  >
                    <Text
                      className={`text-sm font-extrabold ${
                        joining || (joined && !selectedRoster) ? 'text-app-muted' : 'text-squad-cta-text'
                      }`}
                    >
                      {joining ? 'Saving…' : joined ? 'Save Squad' : 'Register'}
                    </Text>
                    {joining ? (
                      <ActivityIndicator color={typeof squadMuted === 'string' ? squadMuted : '#94a3b8'} />
                    ) : (
                      <AppIcon
                        name="arrow-right"
                        size={18}
                        color={typeof squadMuted === 'string' && joined && !selectedRoster
                          ? squadMuted
                          : '#ffffff'}
                      />
                    )}
                  </Pressable>
                </View>
                <View className="mt-2 flex-row items-center justify-center gap-1">
                  <AppIcon name="clock-outline" size={12} color={typeof squadMuted === 'string' ? squadMuted : '#64748b'} />
                  <Text className="text-center text-[10px] leading-4 text-squad-muted">
                    {tournament.registrationEndsAt
                      ? `Roster deadline · ${formatTournamentDate(tournament.registrationEndsAt)} IST`
                      : 'Roster can be updated while registration is open.'}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => {
          if (!cancelingRegistration) setCancelConfirmationOpen(false);
        }}
        transparent
        visible={cancelConfirmationOpen}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-5">
          <Card className="w-full max-w-md p-5">
            <Text className="text-lg font-black text-app-text">Cancel registration?</Text>
            <Text className="mt-2 text-sm leading-5 text-app-muted">
              Your unpaid entry will be removed and the player slot released. You won’t be able to restore this registration.
            </Text>
            <Button
              className="mt-5"
              disabled={cancelingRegistration}
              label={cancelingRegistration ? 'Cancelling…' : 'Yes, cancel registration'}
              onPress={() => void onCancelRegistration()}
              variant="danger"
            />
            <Button
              className="mt-2"
              disabled={cancelingRegistration}
              label="Keep registration"
              onPress={() => setCancelConfirmationOpen(false)}
              variant="secondary"
            />
          </Card>
        </View>
      </Modal>
    </Page>
  );
}
