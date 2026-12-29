import type { Tournament, TournamentStatus } from '../types';

export function getTournamentStatus(tournament: Tournament, now: number): TournamentStatus {
  if (tournament.status === 'Completed' || tournament.status === 'Cancelled') return tournament.status;
  const schedule = [
    tournament.registrationStartsAt,
    tournament.registrationEndsAt,
    tournament.paymentStartsAt,
    tournament.paymentEndsAt,
    tournament.liveAt,
  ];
  if (schedule.some((value) => value === null)) return tournament.status;

  const parsed = schedule.map((value) => Date.parse(value ?? ''));
  const registrationStartsAt = parsed[0] ?? Number.NaN;
  const registrationEndsAt = parsed[1] ?? Number.NaN;
  const paymentStartsAt = parsed[2] ?? Number.NaN;
  const paymentEndsAt = parsed[3] ?? Number.NaN;
  const liveAt = parsed[4] ?? Number.NaN;
  if ([registrationStartsAt, registrationEndsAt, paymentStartsAt, paymentEndsAt, liveAt].some(Number.isNaN)) {
    return tournament.status;
  }
  if (now < registrationStartsAt) return 'Upcoming';
  if (now < registrationEndsAt) return 'Registration open';
  if (now < paymentStartsAt) return 'Registration closed';
  if (now < paymentEndsAt) return 'Payment open';
  if (now < liveAt) return 'Payment closed';
  return 'Live';
}

export function getTournamentMilestone(
  tournament: Tournament,
  status: TournamentStatus,
): { label: string; time: string } {
  const milestones: Record<TournamentStatus, { label: string; time: string | null }> = {
    Upcoming: { label: 'Registration opens', time: tournament.registrationStartsAt },
    'Registration open': { label: 'Registration closes', time: tournament.registrationEndsAt },
    'Registration closed': { label: 'Payment opens', time: tournament.paymentStartsAt },
    'Payment open': { label: 'Payment closes', time: tournament.paymentEndsAt },
    'Payment closed': { label: 'Tournament goes live', time: tournament.liveAt },
    Live: { label: 'Live since', time: tournament.liveAt },
    Completed: { label: 'Tournament date', time: tournament.liveAt },
    Cancelled: { label: 'Scheduled for', time: tournament.liveAt },
  };
  const milestone = milestones[status];
  if (milestone.time && !Number.isNaN(Date.parse(milestone.time))) {
    return { label: milestone.label, time: milestone.time };
  }
  return { label: 'Tournament starts', time: tournament.startsAt };
}
