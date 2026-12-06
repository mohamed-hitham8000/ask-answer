/**
 * Game state machine & server-side enforcement for Midnight (نص الليل).
 * Evaluates countdowns (5s auto-start, 6m reveal deadline, 30s auto-next pause, "خلاص" majority vote),
 * enforces answer secrecy before reveal, and builds sanitized player/admin views.
 */
import { decryptForAdmin, generateId } from './crypto.ts';
import { generateMidnightQuestion } from './gemini.ts';
import {
  getAdminConfig,
  getRound,
  getSession,
  getVote,
  listAnswers,
  listChatMessages,
  listPlayers,
  listReactions,
  listRounds,
  saveRound,
  saveSession,
  saveVote,
} from './store.ts';
import type {
  AnswerRecord,
  EndVoteRecord,
  PlayerRecord,
  ReactionEmoji,
  ReactionRecord,
  RoundRecord,
  SessionRecord,
} from './types.ts';

export const ROUND_DURATION_MS = 6 * 60 * 1000; // 6 minutes
export const AUTO_NEXT_PAUSE_MS = 30 * 1000; // 30 seconds
export const AUTO_START_COUNTDOWN_MS = 5 * 1000; // 5 seconds
export const VOTE_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes
export const VOTE_DURATION_MS = 90 * 1000; // 90 seconds max for a vote

const autoNextLocks = new Set<string>();

export async function triggerAutoNextRound(code: string, roundId: string): Promise<void> {
  const lockKey = `${code}:${roundId}`;
  if (autoNextLocks.has(lockKey)) return;
  autoNextLocks.add(lockKey);

  try {
    const session = await getSession(code);
    if (!session || session.status !== 'playing' || session.activeRoundId !== roundId) return;

    const currentRound = await getRound(code, roundId);
    if (!currentRound || currentRound.status !== 'revealed') return;

    const allRounds = await listRounds(code);
    const previousQuestions = allRounds.map((r) => r.question);
    const nextNumber = allRounds.reduce((max, r) => Math.max(max, r.roundNumber), 0) + 1;

    try {
      const question = await generateMidnightQuestion(previousQuestions);
      const now = Date.now();
      const nextRound: RoundRecord = {
        id: generateId('rnd'),
        sessionCode: code,
        roundNumber: nextNumber,
        question,
        source: 'gemini',
        status: 'active',
        createdAt: now,
        publishedAt: now,
        deadlineAt: null,
        revealedAt: null,
        revealReason: null,
        autoNextAt: null,
        autoNextError: null,
      };
      await saveRound(code, nextRound);
      session.activeRoundId = nextRound.id;
      await saveSession(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      currentRound.autoNextAt = null;
      currentRound.autoNextError = msg;
      await saveRound(code, currentRound);
    }
  } finally {
    autoNextLocks.delete(lockKey);
  }
}

export async function tickSessionState(code: string): Promise<SessionRecord | null> {
  const session = await getSession(code);
  if (!session) return null;

  const now = Date.now();
  let sessionDirty = false;

  // 1. Optional 5-second auto-start countdown in lobby
  if (session.status === 'lobby' && session.autoStartAt && now >= session.autoStartAt) {
    session.status = 'playing';
    session.startedAt = session.autoStartAt;
    session.autoStartAt = null;
    sessionDirty = true;
  }

  const players = await listPlayers(code);
  const activePlayers = players.filter((p) => !p.isDeleted);

  // 2. Evaluate active "خلاص" vote
  if (session.status !== 'ended' && session.activeVoteId) {
    const vote = await getVote(code, session.activeVoteId);
    if (!vote) {
      session.activeVoteId = null;
      sessionDirty = true;
    } else if (vote.status === 'active') {
      const activeIds = new Set(activePlayers.map((p) => p.id));
      let yesCount = 0;
      let noCount = 0;
      for (const [pid, choice] of Object.entries(vote.votes)) {
        if (!activeIds.has(pid)) continue;
        if (choice === 'yes') yesCount += 1;
        if (choice === 'no') noCount += 1;
      }

      const totalActive = activePlayers.length;
      const majorityNeeded = Math.floor(totalActive / 2) + 1;

      if (totalActive > 0 && yesCount >= majorityNeeded) {
        vote.status = 'passed';
        await saveVote(code, vote);
        session.status = 'ended';
        session.endedAt = now;
        session.activeVoteId = null;
        sessionDirty = true;
      } else {
        const impossibleToPass = totalActive > 0 && totalActive - noCount < majorityNeeded;
        const everyoneVoted = totalActive > 0 && yesCount + noCount >= totalActive;
        if (impossibleToPass || everyoneVoted || now >= vote.expiresAt) {
          vote.status = 'failed';
          await saveVote(code, vote);
          session.activeVoteId = null;
          sessionDirty = true;
        }
      }
    }
  }

  // 3. Evaluate active round reveal & auto-next countdown
  if (session.status === 'playing' && session.activeRoundId) {
    const round = await getRound(code, session.activeRoundId);
    if (round) {
      const answers = await listAnswers(code, round.id);
      const answeredSet = new Set(answers.map((a) => a.playerId));
      const allActiveAnswered =
        activePlayers.length > 0 && activePlayers.every((p) => answeredSet.has(p.id));

      if (round.status === 'active') {
        if (allActiveAnswered) {
          round.status = 'revealed';
          round.revealedAt = now;
          round.revealReason = 'all_answered';
          round.autoNextAt = session.autoNextEnabled ? now + AUTO_NEXT_PAUSE_MS : null;
          await saveRound(code, round);
        } else if (round.deadlineAt && now >= round.deadlineAt) {
          round.status = 'revealed';
          round.revealedAt = round.deadlineAt;
          round.revealReason = 'timeout';
          round.autoNextAt = null; // Timeout reveal does NOT auto-advance unless all present players answer later
          await saveRound(code, round);
        }
      } else if (round.status === 'revealed') {
        // If timeout reveal happened earlier, start auto-next pause once all present players have answered
        if (
          round.revealReason === 'timeout' &&
          session.autoNextEnabled &&
          allActiveAnswered &&
          !round.autoNextAt &&
          !round.autoNextError
        ) {
          round.autoNextAt = now + AUTO_NEXT_PAUSE_MS;
          await saveRound(code, round);
        }

        if (session.autoNextEnabled && round.autoNextAt && now >= round.autoNextAt) {
          if (sessionDirty) {
            await saveSession(session);
            sessionDirty = false;
          }
          await triggerAutoNextRound(code, round.id);
          return getSession(code);
        }
      }
    }
  }

  if (sessionDirty) {
    await saveSession(session);
  }
  return session;
}

export interface SanitizedAnswerView {
  id: string;
  playerId: string;
  username: string;
  text: string | null; // Strictly null for players until round is revealed; "مش موجود" synthesized for non-answerers after reveal
  isMissing: boolean;
  isLate: boolean;
  submittedAt: number | null;
  reactions: Record<ReactionEmoji, number>;
  myReaction: ReactionEmoji | null;
  isFunniest: boolean;
}

export interface SanitizedRoundView {
  id: string;
  roundNumber: number;
  question: string;
  source: 'gemini' | 'custom';
  status: 'draft' | 'active' | 'revealed';
  publishedAt: number | null;
  deadlineAt: number | null;
  revealedAt: number | null;
  revealReason: string | null;
  autoNextAt: number | null;
  autoNextError: string | null;
  answeredCount: number;
  totalActivePlayers: number;
  myAnswer: string | null;
  answers: SanitizedAnswerView[];
}

function buildRevealedAnswers(
  players: PlayerRecord[],
  answers: AnswerRecord[],
  reactions: ReactionRecord[],
  viewerPlayerId: string | null,
): SanitizedAnswerView[] {
  const activePlayers = players.filter((p) => !p.isDeleted);
  const answerByPlayer = new Map<string, AnswerRecord>();
  for (const ans of answers) {
    answerByPlayer.set(ans.playerId, ans);
  }

  const reactionCountsByAnswer = new Map<string, Record<ReactionEmoji, number>>();
  const myReactionByAnswer = new Map<string, ReactionEmoji>();

  for (const r of reactions) {
    const counts = reactionCountsByAnswer.get(r.answerId) ?? { '😂': 0, '🔥': 0, '😳': 0 };
    counts[r.emoji] = (counts[r.emoji] ?? 0) + 1;
    reactionCountsByAnswer.set(r.answerId, counts);
    if (viewerPlayerId && r.playerId === viewerPlayerId) {
      myReactionByAnswer.set(r.answerId, r.emoji);
    }
  }

  let maxLaughs = 0;
  for (const ans of answers) {
    const laughs = reactionCountsByAnswer.get(ans.id)?.['😂'] ?? 0;
    if (laughs > maxLaughs) maxLaughs = laughs;
  }

  const rows: SanitizedAnswerView[] = [];

  // Submitted answers (including any player who answered even if later removed)
  for (const ans of answers) {
    const counts = reactionCountsByAnswer.get(ans.id) ?? { '😂': 0, '🔥': 0, '😳': 0 };
    rows.push({
      id: ans.id,
      playerId: ans.playerId,
      username: ans.username,
      text: ans.text,
      isMissing: false,
      isLate: ans.isLate,
      submittedAt: ans.submittedAt,
      reactions: counts,
      myReaction: myReactionByAnswer.get(ans.id) ?? null,
      isFunniest: maxLaughs > 0 && counts['😂'] === maxLaughs,
    });
  }

  // Active players who didn't answer show "مش موجود"
  for (const p of activePlayers) {
    if (!answerByPlayer.has(p.id)) {
      rows.push({
        id: `missing_${p.id}`,
        playerId: p.id,
        username: p.username,
        text: 'مش موجود',
        isMissing: true,
        isLate: false,
        submittedAt: null,
        reactions: { '😂': 0, '🔥': 0, '😳': 0 },
        myReaction: null,
        isFunniest: false,
      });
    }
  }

  return rows;
}

export async function buildPlayerSessionState(code: string, playerId: string) {
  const session = await tickSessionState(code);
  if (!session) return null;

  const [players, rounds, allAnswers, allReactions, chatMessages] = await Promise.all([
    listPlayers(code),
    listRounds(code),
    listAnswers(code),
    listReactions(code),
    listChatMessages(code),
  ]);

  const activePlayers = players.filter((p) => !p.isDeleted);
  const me = players.find((p) => p.id === playerId) ?? null;
  if (!me || me.isDeleted) return null;

  const visibleRounds = rounds.filter((r) => r.status !== 'draft');
  const activeRound = session.activeRoundId
    ? visibleRounds.find((r) => r.id === session.activeRoundId) ?? null
    : null;

  const formatRoundForPlayer = (round: RoundRecord): SanitizedRoundView => {
    const roundAnswers = allAnswers.filter((a) => a.roundId === round.id);
    const roundReactions = allReactions.filter((r) => r.roundId === round.id);
    const myAns = roundAnswers.find((a) => a.playerId === playerId) ?? null;

    // CRITICAL SECURITY INVARIANT:
    // Never include other players' answer text before round.status === 'revealed'!
    const answersView: SanitizedAnswerView[] =
      round.status === 'revealed'
        ? buildRevealedAnswers(players, roundAnswers, roundReactions, playerId)
        : [];

    const activeIds = new Set(activePlayers.map((p) => p.id));
    const answeredActiveCount = roundAnswers.filter((a) => activeIds.has(a.playerId)).length;

    return {
      id: round.id,
      roundNumber: round.roundNumber,
      question: round.question,
      source: round.source,
      status: round.status,
      publishedAt: round.publishedAt,
      deadlineAt: round.deadlineAt,
      revealedAt: round.revealedAt,
      revealReason: round.revealReason,
      autoNextAt: round.autoNextAt,
      autoNextError: round.autoNextError ?? null,
      answeredCount: answeredActiveCount,
      totalActivePlayers: activePlayers.length,
      myAnswer: myAns?.text ?? null,
      answers: answersView,
    };
  };

  let activeVoteView: {
    id: string;
    requesterId: string;
    requesterName: string;
    yesCount: number;
    noCount: number;
    totalActive: number;
    myVote: 'yes' | 'no' | null;
    expiresAt: number;
  } | null = null;

  if (session.activeVoteId) {
    const vote: EndVoteRecord | null = await getVote(code, session.activeVoteId);
    if (vote && vote.status === 'active') {
      const activeIds = new Set(activePlayers.map((p) => p.id));
      let yesCount = 0;
      let noCount = 0;
      for (const [pid, choice] of Object.entries(vote.votes)) {
        if (!activeIds.has(pid)) continue;
        if (choice === 'yes') yesCount += 1;
        if (choice === 'no') noCount += 1;
      }
      activeVoteView = {
        id: vote.id,
        requesterId: vote.requesterId,
        requesterName: vote.requesterName,
        yesCount,
        noCount,
        totalActive: activePlayers.length,
        myVote: vote.votes[playerId] ?? null,
        expiresAt: vote.expiresAt,
      };
    }
  }

  const voteCooldownRemainingMs = me.lastVoteRequestedAt
    ? Math.max(0, me.lastVoteRequestedAt + VOTE_COOLDOWN_MS - Date.now())
    : 0;

  return {
    serverTime: Date.now(),
    session: {
      code: session.code,
      status: session.status,
      autoStartCount: session.autoStartCount,
      autoStartAt: session.autoStartAt,
      autoNextEnabled: session.autoNextEnabled,
      createdAt: session.createdAt,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
    },
    me: {
      id: me.id,
      username: me.username,
      isMuted: me.isMuted,
      voteCooldownRemainingMs,
    },
    players: activePlayers.map((p) => ({
      id: p.id,
      username: p.username,
      isMuted: p.isMuted,
      joinedAt: p.joinedAt,
      hasAnsweredCurrent: activeRound
        ? allAnswers.some((a) => a.roundId === activeRound.id && a.playerId === p.id)
        : false,
    })),
    currentRound: activeRound ? formatRoundForPlayer(activeRound) : null,
    archiveRounds: visibleRounds
      .filter((r) => r.status === 'revealed')
      .sort((a, b) => b.roundNumber - a.roundNumber)
      .map(formatRoundForPlayer),
    activeVote: activeVoteView,
    chat: chatMessages.map((m) => ({
      id: m.id,
      playerId: m.playerId,
      username: m.username,
      text: m.text,
      createdAt: m.createdAt,
    })),
  };
}

export async function buildAdminSessionDetail(code: string) {
  const session = await tickSessionState(code);
  if (!session) return null;

  const [adminCfg, players, rounds, allAnswers, allReactions, chatMessages] = await Promise.all([
    getAdminConfig(),
    listPlayers(code),
    listRounds(code),
    listAnswers(code),
    listReactions(code),
    listChatMessages(code),
  ]);

  const activePlayers = players.filter((p) => !p.isDeleted);

  const formattedRounds = rounds
    .slice()
    .sort((a, b) => b.roundNumber - a.roundNumber)
    .map((round) => {
      const roundAnswers = allAnswers.filter((a) => a.roundId === round.id);
      const roundReactions = allReactions.filter((r) => r.roundId === round.id);

      // Admin sees ALL submitted answers even before reveal
      const adminAnswers = buildRevealedAnswers(
        round.status === 'revealed' ? players : [],
        roundAnswers,
        roundReactions,
        null,
      );

      return {
        id: round.id,
        roundNumber: round.roundNumber,
        question: round.question,
        source: round.source,
        status: round.status,
        createdAt: round.createdAt,
        publishedAt: round.publishedAt,
        deadlineAt: round.deadlineAt,
        revealedAt: round.revealedAt,
        revealReason: round.revealReason,
        autoNextAt: round.autoNextAt,
        autoNextError: round.autoNextError ?? null,
        answeredCount: roundAnswers.length,
        totalActivePlayers: activePlayers.length,
        answers: adminAnswers,
      };
    });

  return {
    serverTime: Date.now(),
    session,
    players: activePlayers.map((p) => ({
      id: p.id,
      username: p.username,
      isMuted: p.isMuted,
      joinedAt: p.joinedAt,
      lastSeenAt: p.lastSeenAt,
      returnCode: decryptForAdmin(p.returnCodeEncrypted, adminCfg.signingSecret),
    })),
    rounds: formattedRounds,
    chat: chatMessages,
  };
}
