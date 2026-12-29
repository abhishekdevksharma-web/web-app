export type TournamentStatus =
  | 'Upcoming'
  | 'Registration open'
  | 'Registration closed'
  | 'Payment open'
  | 'Payment closed'
  | 'Live'
  | 'Completed'
  | 'Cancelled';
export type TournamentFormat = 'Solo' | 'Duo' | 'Squad';
export type TournamentPublicationStatus = 'REVIEW' | 'PUBLISHED';

export type Tournament = {
  id: string;
  game: string;
  title: string;
  format: TournamentFormat;
  startsAt: string;
  registrationStartsAt: string | null;
  registrationEndsAt: string | null;
  paymentStartsAt: string | null;
  paymentEndsAt: string | null;
  liveAt: string | null;
  entryFee: number;
  prizePool: number;
  registered: number;
  capacity: number;
  status: TournamentStatus;
  publicationStatus: TournamentPublicationStatus;
  accent: 'purple' | 'cyan' | 'orange' | 'green';
  rules: string;
  winner?: string;
  prizeAwarded: boolean;
};

export type TournamentRosterMember = {
  name: string;
  uid: string;
  isCaptain: boolean;
};

export type TournamentRosterInput = {
  captain: {
    name: string;
    uid: string;
  };
  teammates: {
    name: string;
    uid: string;
  }[];
};

export type WalletTransaction = {
  id: string;
  title: string;
  detail: string;
  amount: number;
  createdAt: string;
  status: 'Complete' | 'Pending' | 'Paid' | 'Rejected';
};

export type WithdrawalRequest = {
  id: string;
  upiId: string;
  amount: number;
  requestedAt: string;
  status: 'Pending' | 'Paid' | 'Rejected';
};
