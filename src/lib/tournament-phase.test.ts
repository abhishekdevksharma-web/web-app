import assert from 'node:assert/strict';
import test from 'node:test';
import { getTournamentMilestone, getTournamentStatus } from './tournament-phase';
import type { Tournament } from '../types';

function makeTournament(overrides: Partial<Tournament> = {}): Tournament {
  return {
    id: 'cup-1',
    game: 'BGMI',
    title: 'BGMI Squad Challenge',
    format: 'Squad',
    startsAt: '2027-01-11T12:30:00.000Z',
    registrationStartsAt: '2026-12-29T12:30:00.000Z',
    registrationEndsAt: '2027-01-03T12:30:00.000Z',
    paymentStartsAt: '2027-01-06T12:30:00.000Z',
    paymentEndsAt: '2027-01-10T12:30:00.000Z',
    liveAt: '2027-01-11T12:30:00.000Z',
    entryFee: 60,
    prizePool: 1500,
    registered: 0,
    capacity: 25,
    status: 'Registration open',
    publicationStatus: 'PUBLISHED',
    accent: 'purple',
    rules: '',
    prizeAwarded: false,
    ...overrides,
  };
}

test('labels the next scheduled event for the current tournament phase', () => {
  const tournament = makeTournament();
  const cases = [
    { now: Date.parse('2026-12-28T12:30:00.000Z'), label: 'Registration opens', time: tournament.registrationStartsAt },
    { now: Date.parse('2027-01-04T12:30:00.000Z'), label: 'Payment opens', time: tournament.paymentStartsAt },
    { now: Date.parse('2027-01-07T12:30:00.000Z'), label: 'Payment closes', time: tournament.paymentEndsAt },
  ];

  for (const item of cases) {
    const status = getTournamentStatus(tournament, item.now);
    assert.deepEqual(getTournamentMilestone(tournament, status), {
      label: item.label,
      time: item.time,
    });
  }
});

test('uses the tournament start time when no phase schedule exists', () => {
  const tournament = makeTournament({
    registrationStartsAt: null,
    registrationEndsAt: null,
    paymentStartsAt: null,
    paymentEndsAt: null,
    liveAt: null,
  });
  const status = getTournamentStatus(tournament, Date.parse('2026-12-28T12:30:00.000Z'));

  assert.deepEqual(getTournamentMilestone(tournament, status), {
    label: 'Tournament starts',
    time: tournament.startsAt,
  });
});
