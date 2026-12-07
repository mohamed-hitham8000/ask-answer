import type { QuestionCategory } from './data/questionsBank';

export type SessionStatus = 'lobby' | 'playing' | 'ended';
export type RoundStatus = 'draft' | 'active' | 'revealed';
export type ReactionEmoji = '😂' | '🔥' | '😳';
export type VoteChoice = 'yes' | 'no';
export type VoteStatus = 'active' | 'passed' | 'failed';

export interface RoomDoc {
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
}

export interface PlayerDoc {
  id: string;
  roomCode: string;
  username: string;
  usernameLower: string;
  returnCode: string;
  isMuted: boolean;
  isDeleted: boolean;
  joinedAt: number;
  lastSeenAt: number;
  lastVoteRequestedAt: number | null;
}

export interface RoundDoc {
  id: string;
  roomCode: string;
  roundNumber: number;
  question: string;
  category: QuestionCategory | 'custom';
  source: 'bank' | 'custom';
  status: RoundStatus;
  createdAt: number;
  publishedAt: number | null;
  deadlineAt: number | null;
  revealedAt: number | null;
  revealReason: 'all_answered' | 'timeout' | 'admin' | null;
  autoNextAt: number | null;
}

export interface AnswerDoc {
  id: string;
  roomCode: string;
  roundId: string;
  playerId: string;
  username: string;
  text: string;
  submittedAt: number;
  isLate: boolean;
}

export interface ReactionDoc {
  id: string;
  roomCode: string;
  roundId: string;
  answerId: string;
  playerId: string;
  emoji: ReactionEmoji;
  createdAt: number;
}

export interface ChatMessageDoc {
  id: string;
  roomCode: string;
  playerId: string;
  username: string;
  text: string;
  createdAt: number;
}

export interface EndVoteDoc {
  id: string;
  roomCode: string;
  requesterId: string;
  requesterName: string;
  status: VoteStatus;
  votes: Record<string, VoteChoice>;
  createdAt: number;
  expiresAt: number;
}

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
  category: QuestionCategory | 'custom';
  source: 'bank' | 'custom';
  status: RoundStatus;
  publishedAt: number | null;
  deadlineAt: number | null;
  revealedAt: number | null;
  revealReason: string | null;
  autoNextAt: number | null;
  answeredCount: number;
  totalActivePlayers: number;
  myAnswer: string | null;
  answers: SanitizedAnswer[];
}

export type ChatMessage = ChatMessageDoc;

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
  session: RoomDoc;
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

export interface AdminSessionSummary extends RoomDoc {
  playerCount: number;
  roundCount: number;
}

export interface CustomQuestionDoc {
  id: string;
  text: string;
  category: QuestionCategory;
  createdAt: number;
  updatedAt: number;
}

export interface AdminSessionDetail {
  session: RoomDoc;
  players: PlayerDoc[];
  rounds: Array<
    RoundDoc & {
      answeredCount: number;
      totalActivePlayers: number;
      answers: SanitizedAnswer[];
    }
  >;
  chat: ChatMessage[];
}
