/**
 * Shared TypeScript types for Midnight (نص الليل) backend.
 * Uses erasable TypeScript syntax only so Node 22 native strip-types works seamlessly.
 */

export type SessionStatus = 'lobby' | 'playing' | 'ended';
export type RoundStatus = 'draft' | 'active' | 'revealed';
export type RevealReason = 'all_answered' | 'timeout' | 'admin';
export type ReactionEmoji = '😂' | '🔥' | '😳';
export type VoteChoice = 'yes' | 'no';
export type VoteStatus = 'active' | 'passed' | 'failed';

export interface SessionRecord {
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

export interface PlayerRecord {
  id: string;
  sessionCode: string;
  username: string;
  usernameLower: string;
  returnCodeHash: string;
  returnCodeEncrypted: string;
  tokenHash: string;
  isMuted: boolean;
  isDeleted: boolean;
  joinedAt: number;
  lastSeenAt: number;
  lastVoteRequestedAt: number | null;
}

export interface RoundRecord {
  id: string;
  sessionCode: string;
  roundNumber: number;
  question: string;
  source: 'gemini' | 'custom';
  status: RoundStatus;
  createdAt: number;
  publishedAt: number | null;
  deadlineAt: number | null;
  revealedAt: number | null;
  revealReason: RevealReason | null;
  autoNextAt: number | null;
  autoNextError?: string | null;
}

export interface AnswerRecord {
  id: string;
  sessionCode: string;
  roundId: string;
  playerId: string;
  username: string;
  text: string;
  submittedAt: number;
  isLate: boolean;
}

export interface ReactionRecord {
  id: string;
  sessionCode: string;
  roundId: string;
  answerId: string;
  playerId: string;
  emoji: ReactionEmoji;
  createdAt: number;
}

export interface ChatMessageRecord {
  id: string;
  sessionCode: string;
  playerId: string;
  username: string;
  text: string;
  createdAt: number;
}

export interface EndVoteRecord {
  id: string;
  sessionCode: string;
  requesterId: string;
  requesterName: string;
  status: VoteStatus;
  votes: Record<string, VoteChoice>;
  createdAt: number;
  expiresAt: number;
}

export interface AdminConfigRecord {
  username: string;
  passwordHash: string;
  signingSecret: string;
  updatedAt: number;
}
