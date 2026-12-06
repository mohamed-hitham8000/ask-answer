export type SessionStatus = 'lobby' | 'playing' | 'ended';
export type RoundStatus = 'draft' | 'active' | 'revealed';
export type ReactionEmoji = '😂' | '🔥' | '😳';

export interface SanitizedAnswer {
  id: string;
  playerId: string;
  username: string;
  text: string | null;
  isMissing: boolean;
  isLate: boolean;
  submittedAt: number | null;
  reactions: Record<ReactionEmoji, number>;
  myReaction: ReactionEmoji | null;
  isFunniest: boolean;
}

export interface SanitizedRound {
  id: string;
  roundNumber: number;
  question: string;
  source: 'gemini' | 'custom';
  status: RoundStatus;
  publishedAt: number | null;
  deadlineAt: number | null;
  revealedAt: number | null;
  revealReason: string | null;
  autoNextAt: number | null;
  autoNextError: string | null;
  answeredCount: number;
  totalActivePlayers: number;
  myAnswer: string | null;
  answers: SanitizedAnswer[];
}

export interface ChatMessage {
  id: string;
  playerId: string;
  username: string;
  text: string;
  createdAt: number;
}

export interface ActiveVote {
  id: string;
  requesterId: string;
  requesterName: string;
  yesCount: number;
  noCount: number;
  totalActive: number;
  myVote: 'yes' | 'no' | null;
  expiresAt: number;
}

export interface PlayerSessionState {
  serverTime: number;
  session: {
    code: string;
    status: SessionStatus;
    autoStartCount: number | null;
    autoStartAt: number | null;
    autoNextEnabled: boolean;
    createdAt: number;
    startedAt: number | null;
    endedAt: number | null;
  };
  me: {
    id: string;
    username: string;
    isMuted: boolean;
    voteCooldownRemainingMs: number;
  };
  players: Array<{
    id: string;
    username: string;
    isMuted: boolean;
    joinedAt: number;
    hasAnsweredCurrent: boolean;
  }>;
  currentRound: SanitizedRound | null;
  archiveRounds: SanitizedRound[];
  activeVote: ActiveVote | null;
  chat: ChatMessage[];
}

export interface AdminSessionSummary {
  code: string;
  status: SessionStatus;
  autoStartCount: number | null;
  autoStartAt: number | null;
  autoNextEnabled: boolean;
  createdAt: number;
  startedAt: number | null;
  endedAt: number | null;
  playerCount: number;
  roundCount: number;
}

export interface AdminSessionDetail {
  serverTime: number;
  session: {
    code: string;
    status: SessionStatus;
    autoStartCount: number | null;
    autoStartAt: number | null;
    autoNextEnabled: boolean;
    createdAt: number;
    startedAt: number | null;
    endedAt: number | null;
    activeRoundId: string | null;
    activeVoteId: string | null;
  };
  players: Array<{
    id: string;
    username: string;
    isMuted: boolean;
    joinedAt: number;
    lastSeenAt: number;
    returnCode: string;
  }>;
  rounds: Array<{
    id: string;
    roundNumber: number;
    question: string;
    source: 'gemini' | 'custom';
    status: RoundStatus;
    createdAt: number;
    publishedAt: number | null;
    deadlineAt: number | null;
    revealedAt: number | null;
    revealReason: string | null;
    autoNextAt: number | null;
    autoNextError: string | null;
    answeredCount: number;
    totalActivePlayers: number;
    answers: SanitizedAnswer[];
  }>;
  chat: ChatMessage[];
}
