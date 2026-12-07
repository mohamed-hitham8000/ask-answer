/**
 * Pure Frontend Firestore Service for Midnight (نص الليل).
 * Manages rooms, players, local question bank rounds, answers, reactions,
 * "خلاص" majority votes, real-time group chat, and admin controls directly via Firestore.
 */
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { pickNextQuestion, type QuestionBankItem, type QuestionCategory } from '../data/questionsBank';
import type {
  ActiveVote,
  AdminSessionDetail,
  AdminSessionSummary,
  AnswerDoc,
  ChatMessageDoc,
  CustomQuestionDoc,
  EndVoteDoc,
  PlayerDoc,
  PlayerSessionState,
  ReactionDoc,
  ReactionEmoji,
  RoomDoc,
  RoundDoc,
  SanitizedAnswer,
  SanitizedRound,
  VoteChoice,
} from '../types';
import { OperationType, db, handleFirestoreError } from './firebase';

export const ROUND_DURATION_MS = 6 * 60 * 1000; // 6 minutes
export const AUTO_NEXT_PAUSE_MS = 30 * 1000; // 30 seconds
export const AUTO_START_COUNTDOWN_MS = 5 * 1000; // 5 seconds
export const VOTE_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes
export const VOTE_DURATION_MS = 90 * 1000; // 90 seconds

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PLAYER_SESSION_KEY = 'midnight_player_session_v1';
const ADMIN_SESSION_KEY = 'midnight_admin_session_v1';
const RATE_LIMIT_PREFIX = 'midnight_rl_v1_';

// SHA-256 of default fallback admin password when VITE_ADMIN_PASSWORD is not configured
const DEFAULT_ADMIN_PASSWORD_HASH =
  '82f49e0526a7af994291007ef4b3ae3d22ef3009feec0399f6c49b50c6b255e7';

export interface SavedPlayerSession {
  roomCode: string;
  playerId: string;
  username: string;
}

function generateId(prefix = 'id'): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function generateRoomCode(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function generateReturnCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return ((arr[0] % 9000) + 1000).toString();
}

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

// ==================== LOCAL SESSION & RATE LIMIT ====================

export function getSavedPlayerSession(): SavedPlayerSession | null {
  try {
    const raw = localStorage.getItem(PLAYER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedPlayerSession;
    if (!parsed?.roomCode || !parsed?.playerId || !parsed?.username) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePlayerSession(session: SavedPlayerSession): void {
  try {
    localStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage quota
  }
}

export function clearPlayerSession(): void {
  try {
    localStorage.removeItem(PLAYER_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getSavedAdminSession(): { username: string } | null {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { username?: string };
    return parsed?.username ? { username: parsed.username } : null;
  } catch {
    return null;
  }
}

export function clearAdminSession(): void {
  try {
    localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // ignore
  }
}

interface RateLimitRecord {
  failures: number;
  lockedUntil: number;
}

function checkRateLimit(key: string, maxAttempts = 5): { allowed: boolean; remaining: number; retrySeconds: number } {
  try {
    const raw = localStorage.getItem(RATE_LIMIT_PREFIX + key);
    if (!raw) return { allowed: true, remaining: maxAttempts, retrySeconds: 0 };
    const rec = JSON.parse(raw) as RateLimitRecord;
    const now = Date.now();
    if (rec.lockedUntil > now) {
      return {
        allowed: false,
        remaining: 0,
        retrySeconds: Math.ceil((rec.lockedUntil - now) / 1000),
      };
    }
    if (rec.lockedUntil > 0 && rec.lockedUntil <= now) {
      localStorage.removeItem(RATE_LIMIT_PREFIX + key);
      return { allowed: true, remaining: maxAttempts, retrySeconds: 0 };
    }
    return { allowed: true, remaining: Math.max(0, maxAttempts - rec.failures), retrySeconds: 0 };
  } catch {
    return { allowed: true, remaining: maxAttempts, retrySeconds: 0 };
  }
}

function recordRateFailure(key: string, maxAttempts = 5, lockMs = 10 * 60 * 1000): {
  locked: boolean;
  remaining: number;
  retrySeconds: number;
} {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(RATE_LIMIT_PREFIX + key);
    const prev = raw ? (JSON.parse(raw) as RateLimitRecord) : { failures: 0, lockedUntil: 0 };
    const failures = (prev.lockedUntil <= now ? prev.failures : 0) + 1;
    if (failures >= maxAttempts) {
      localStorage.setItem(RATE_LIMIT_PREFIX + key, JSON.stringify({ failures, lockedUntil: now + lockMs }));
      return { locked: true, remaining: 0, retrySeconds: Math.ceil(lockMs / 1000) };
    }
    localStorage.setItem(RATE_LIMIT_PREFIX + key, JSON.stringify({ failures, lockedUntil: 0 }));
    return { locked: false, remaining: maxAttempts - failures, retrySeconds: 0 };
  } catch {
    return { locked: false, remaining: maxAttempts - 1, retrySeconds: 0 };
  }
}

function clearRateLimit(key: string): void {
  try {
    localStorage.removeItem(RATE_LIMIT_PREFIX + key);
  } catch {
    // ignore
  }
}

function formatLockMessage(seconds: number): string {
  const mins = Math.max(1, Math.ceil(seconds / 60));
  return `تم قفل المحاولات مؤقتاً لكثرة الأخطاء. جرب تاني بعد ${mins} دقيقة.`;
}

// ==================== ADMIN AUTH ====================

function getConfiguredAdminUsername(): string {
  return import.meta.env.VITE_ADMIN_USERNAME?.trim() || 'mohamed';
}

async function getExpectedAdminPasswordHash(): Promise<{ username: string; hash: string }> {
  const envUser = getConfiguredAdminUsername();
  const envPass = import.meta.env.VITE_ADMIN_PASSWORD?.trim();

  try {
    const snap = await getDoc(doc(db, 'rooms_meta', 'admin'));
    if (snap.exists()) {
      const data = snap.data() as { username?: string; passwordHash?: string };
      if (data.passwordHash) {
        return {
          username: data.username || envUser,
          hash: data.passwordHash,
        };
      }
    }
  } catch {
    // Fallback cleanly to env/default hash if meta doc doesn't exist yet
  }

  const hash = envPass ? await sha256Hex(envPass) : DEFAULT_ADMIN_PASSWORD_HASH;
  return { username: envUser, hash };
}

export async function loginAdmin(username: string, password: string): Promise<{ username: string }> {
  const gate = checkRateLimit('admin_login', 8);
  if (!gate.allowed) {
    throw new Error(formatLockMessage(gate.retrySeconds));
  }

  const expected = await getExpectedAdminPasswordHash();
  const inputHash = await sha256Hex(password);

  if (username.trim().toLowerCase() !== expected.username.toLowerCase() || inputHash !== expected.hash) {
    recordRateFailure('admin_login', 8);
    throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة.');
  }

  clearRateLimit('admin_login');
  localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify({ username: expected.username, loggedInAt: Date.now() }));
  return { username: expected.username };
}

export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<void> {
  if (newPassword.length < 6 || newPassword.length > 128) {
    throw new Error('كلمة المرور الجديدة لازم تكون 6 حروف على الأقل.');
  }
  const expected = await getExpectedAdminPasswordHash();
  const currHash = await sha256Hex(currentPassword);
  if (currHash !== expected.hash) {
    throw new Error('كلمة المرور الحالية غلط.');
  }
  const nextHash = await sha256Hex(newPassword);
  try {
    await setDoc(doc(db, 'rooms_meta', 'admin'), {
      username: expected.username,
      passwordHash: nextHash,
      updatedAt: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'rooms_meta/admin');
  }
}

// ==================== PLAYER JOIN & ROOM CHECK ====================

export async function checkRoomCode(rawCode: string): Promise<{
  valid: boolean;
  code: string;
  status: string;
  playerCount: number;
  autoStartCount: number | null;
}> {
  const gate = checkRateLimit('room_code', 5);
  if (!gate.allowed) {
    throw new Error(formatLockMessage(gate.retrySeconds));
  }

  const code = normalizeCode(rawCode);
  if (code.length !== 5) {
    const fail = recordRateFailure('room_code', 5);
    throw new Error(
      fail.locked
        ? formatLockMessage(fail.retrySeconds)
        : `كود الجلسة لازم يكون 5 حروف/أرقام (متبقي ${fail.remaining} محاولات).`,
    );
  }

  let roomSnap;
  try {
    roomSnap = await getDoc(doc(db, 'rooms', code));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `rooms/${code}`);
  }

  if (!roomSnap.exists()) {
    const fail = recordRateFailure('room_code', 5);
    throw new Error(
      fail.locked
        ? formatLockMessage(fail.retrySeconds)
        : `كود الجلسة ده مش موجود (متبقي ${fail.remaining} محاولات).`,
    );
  }

  clearRateLimit('room_code');
  const room = roomSnap.data() as RoomDoc;
  const playersSnap = await getDocs(collection(db, 'rooms', code, 'players'));
  const activeCount = playersSnap.docs
    .map((d) => d.data() as PlayerDoc)
    .filter((p) => !p.isDeleted).length;

  return {
    valid: true,
    code: room.code,
    status: room.status,
    playerCount: activeCount,
    autoStartCount: room.autoStartCount ?? null,
  };
}

export class ReturnCodeRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReturnCodeRequiredError';
  }
}

export async function joinRoom(
  rawCode: string,
  rawUsername: string,
  returnCode?: string,
): Promise<{
  session: SavedPlayerSession;
  returnCodeShownOnce: string | null;
}> {
  const code = normalizeCode(rawCode);
  const cleanName = rawUsername.trim().replace(/\s+/g, ' ');
  if (cleanName.length < 2 || cleanName.length > 24) {
    throw new Error('اسم المستخدم لازم يكون بين حرفين و24 حرف.');
  }

  const usernameLower = cleanName.toLowerCase();
  const reservedAdmin = getConfiguredAdminUsername().toLowerCase();
  if (usernameLower === 'mohamed' || usernameLower === reservedAdmin) {
    throw new Error('الاسم ده محجوز للمضيف، اختار اسم تاني.');
  }

  const roomRef = doc(db, 'rooms', code);
  const roomSnap = await getDoc(roomRef);
  if (!roomSnap.exists()) {
    throw new Error('الغرفة غير موجودة.');
  }
  const room = roomSnap.data() as RoomDoc;

  const playersSnap = await getDocs(collection(db, 'rooms', code, 'players'));
  const players = playersSnap.docs.map((d) => d.data() as PlayerDoc);
  const existing = players.find((p) => !p.isDeleted && p.usernameLower === usernameLower) ?? null;

  if (existing) {
    if (!returnCode || !returnCode.trim()) {
      throw new ReturnCodeRequiredError(
        'الاسم ده موجود بالفعل في الجلسة. اكتب كود الرجوع المكون من 4 أرقام.',
      );
    }

    const lockKey = `rc_${code}_${usernameLower}`;
    const gate = checkRateLimit(lockKey, 5);
    if (!gate.allowed) {
      throw new Error(formatLockMessage(gate.retrySeconds));
    }

    const trimmedCode = returnCode.trim();
    if (!/^\d{4}$/.test(trimmedCode) || trimmedCode !== existing.returnCode) {
      const fail = recordRateFailure(lockKey, 5);
      throw new Error(
        fail.locked
          ? formatLockMessage(fail.retrySeconds)
          : `كود الرجوع غلط (متبقي ${fail.remaining} محاولات).`,
      );
    }

    clearRateLimit(lockKey);
    await updateDoc(doc(db, 'rooms', code, 'players', existing.id), {
      lastSeenAt: Date.now(),
    });

    const session: SavedPlayerSession = {
      roomCode: code,
      playerId: existing.id,
      username: existing.username,
    };
    savePlayerSession(session);
    return { session, returnCodeShownOnce: null };
  }

  if (room.status === 'ended') {
    throw new Error('الجلسة دي خلصت بالفعل، مينفعش تدخلها كلاعب جديد.');
  }

  const now = Date.now();
  const playerId = generateId('plr');
  const newReturnCode = generateReturnCode();
  const newPlayer: PlayerDoc = {
    id: playerId,
    roomCode: code,
    username: cleanName,
    usernameLower,
    returnCode: newReturnCode,
    isMuted: false,
    isDeleted: false,
    joinedAt: now,
    lastSeenAt: now,
    lastVoteRequestedAt: null,
  };

  try {
    await setDoc(doc(db, 'rooms', code, 'players', playerId), newPlayer);

    const activeCount = players.filter((p) => !p.isDeleted).length + 1;
    if (
      room.status === 'lobby' &&
      room.autoStartCount &&
      activeCount >= room.autoStartCount &&
      !room.autoStartAt
    ) {
      await updateDoc(roomRef, {
        autoStartAt: now + AUTO_START_COUNTDOWN_MS,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rooms/${code}/players/${playerId}`);
  }

  const session: SavedPlayerSession = {
    roomCode: code,
    playerId,
    username: cleanName,
  };
  savePlayerSession(session);
  return { session, returnCodeShownOnce: newReturnCode };
}

export async function adminJoinRoomAsPlayer(
  rawCode: string,
  adminUsername: string,
): Promise<SavedPlayerSession> {
  const code = normalizeCode(rawCode);
  const roomRef = doc(db, 'rooms', code);
  const roomSnap = await getDoc(roomRef);
  if (!roomSnap.exists()) {
    throw new Error('الجلسة غير موجودة.');
  }
  const room = roomSnap.data() as RoomDoc;

  const displayName = `${adminUsername} (المضيف)`.slice(0, 24);
  const usernameLower = displayName.toLowerCase();

  const playersSnap = await getDocs(collection(db, 'rooms', code, 'players'));
  const players = playersSnap.docs.map((d) => d.data() as PlayerDoc);
  const existing = players.find((p) => !p.isDeleted && p.usernameLower === usernameLower) ?? null;
  const now = Date.now();

  if (existing) {
    await updateDoc(doc(db, 'rooms', code, 'players', existing.id), { lastSeenAt: now });
    const session: SavedPlayerSession = {
      roomCode: code,
      playerId: existing.id,
      username: existing.username,
    };
    savePlayerSession(session);
    return session;
  }

  if (room.status === 'ended') {
    throw new Error('الجلسة انتهت بالفعل.');
  }

  const playerId = generateId('plr');
  const newPlayer: PlayerDoc = {
    id: playerId,
    roomCode: code,
    username: displayName,
    usernameLower,
    returnCode: generateReturnCode(),
    isMuted: false,
    isDeleted: false,
    joinedAt: now,
    lastSeenAt: now,
    lastVoteRequestedAt: null,
  };

  await setDoc(doc(db, 'rooms', code, 'players', playerId), newPlayer);

  const activeCount = players.filter((p) => !p.isDeleted).length + 1;
  if (
    room.status === 'lobby' &&
    room.autoStartCount &&
    activeCount >= room.autoStartCount &&
    !room.autoStartAt
  ) {
    await updateDoc(roomRef, {
      autoStartAt: now + AUTO_START_COUNTDOWN_MS,
    });
  }

  const session: SavedPlayerSession = {
    roomCode: code,
    playerId,
    username: displayName,
  };
  savePlayerSession(session);
  return session;
}

export async function verifySavedPlayerSession(saved: SavedPlayerSession): Promise<boolean> {
  try {
    const [roomSnap, playerSnap] = await Promise.all([
      getDoc(doc(db, 'rooms', saved.roomCode)),
      getDoc(doc(db, 'rooms', saved.roomCode, 'players', saved.playerId)),
    ]);
    if (!roomSnap.exists() || !playerSnap.exists()) return false;
    const p = playerSnap.data() as PlayerDoc;
    return !p.isDeleted;
  } catch {
    return false;
  }
}

// ==================== DISTRIBUTED STATE & TIMER EVALUATION ====================

const autoNextLocks = new Set<string>();
const tickLocks = new Set<string>();

export async function triggerAutoNextRound(
  roomCode: string,
  expectedRoundId: string,
  category: QuestionCategory | 'all' = 'all',
): Promise<void> {
  const lockKey = `${roomCode}:${expectedRoundId}`;
  if (autoNextLocks.has(lockKey)) return;
  autoNextLocks.add(lockKey);

  try {
    const [roundsSnap, customQuestions] = await Promise.all([
      getDocs(collection(db, 'rooms', roomCode, 'rounds')),
      fetchCustomQuestions(),
    ]);
    const allRounds = roundsSnap.docs.map((d) => d.data() as RoundDoc);
    const usedQuestions = allRounds.map((r) => r.question);
    const nextNumber = allRounds.reduce((max, r) => Math.max(max, r.roundNumber), 0) + 1;

    const picked = pickNextQuestion(usedQuestions, category, customQuestions);
    const nextRoundId = generateId('rnd');
    const now = Date.now();

    const nextRound: RoundDoc = {
      id: nextRoundId,
      roomCode,
      roundNumber: nextNumber,
      question: picked.text,
      category: picked.category,
      source: picked.isCustom ? 'custom' : 'bank',
      status: 'active',
      createdAt: now,
      publishedAt: now,
      deadlineAt: null,
      revealedAt: null,
      revealReason: null,
      autoNextAt: null,
    };

    // Transaction prevents duplicate next rounds when multiple devices trigger simultaneously
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomCode);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as RoomDoc;
      if (room.status !== 'playing' || room.activeRoundId !== expectedRoundId) return;

      const curRoundRef = doc(db, 'rooms', roomCode, 'rounds', expectedRoundId);
      const curRoundSnap = await tx.get(curRoundRef);
      if (!curRoundSnap.exists()) return;
      const curRound = curRoundSnap.data() as RoundDoc;
      if (curRound.status !== 'revealed') return;

      tx.set(doc(db, 'rooms', roomCode, 'rounds', nextRoundId), nextRound);
      tx.update(roomRef, { activeRoundId: nextRoundId });
    });
  } finally {
    autoNextLocks.delete(lockKey);
  }
}

export async function evaluateRoomTimers(
  roomCode: string,
  room: RoomDoc,
  players: PlayerDoc[],
  rounds: RoundDoc[],
  answers: AnswerDoc[],
  votes: EndVoteDoc[],
): Promise<void> {
  if (tickLocks.has(roomCode)) return;
  const now = Date.now();
  const activePlayers = players.filter((p) => !p.isDeleted);

  const needsAutoStart = room.status === 'lobby' && Boolean(room.autoStartAt && now >= room.autoStartAt);
  const activeVote = room.activeVoteId ? votes.find((v) => v.id === room.activeVoteId) : undefined;
  const activeRound = room.activeRoundId ? rounds.find((r) => r.id === room.activeRoundId) : undefined;

  let voteNeedsTransition = false;
  let voteOutcome: 'passed' | 'failed' | null = null;
  if (room.status !== 'ended' && activeVote && activeVote.status === 'active') {
    const activeIds = new Set(activePlayers.map((p) => p.id));
    let yesCount = 0;
    let noCount = 0;
    for (const [pid, choice] of Object.entries(activeVote.votes)) {
      if (!activeIds.has(pid)) continue;
      if (choice === 'yes') yesCount += 1;
      if (choice === 'no') noCount += 1;
    }
    const totalActive = activePlayers.length;
    const majorityNeeded = Math.floor(totalActive / 2) + 1;
    if (totalActive > 0 && yesCount >= majorityNeeded) {
      voteNeedsTransition = true;
      voteOutcome = 'passed';
    } else if (
      (totalActive > 0 && totalActive - noCount < majorityNeeded) ||
      (totalActive > 0 && yesCount + noCount >= totalActive) ||
      now >= activeVote.expiresAt
    ) {
      voteNeedsTransition = true;
      voteOutcome = 'failed';
    }
  }

  let roundNeedsReveal: 'all_answered' | 'timeout' | null = null;
  let roundNeedsAutoNextStart = false;
  let roundNeedsAutoNextAdvance = false;

  if (room.status === 'playing' && activeRound) {
    const roundAnswers = answers.filter((a) => a.roundId === activeRound.id);
    const answeredIds = new Set(roundAnswers.map((a) => a.playerId));
    const allAnswered = activePlayers.length > 0 && activePlayers.every((p) => answeredIds.has(p.id));

    if (activeRound.status === 'active') {
      if (allAnswered) {
        roundNeedsReveal = 'all_answered';
      } else if (activeRound.deadlineAt && now >= activeRound.deadlineAt) {
        roundNeedsReveal = 'timeout';
      }
    } else if (activeRound.status === 'revealed' && room.autoNextEnabled) {
      if (activeRound.revealReason === 'timeout' && allAnswered && !activeRound.autoNextAt) {
        roundNeedsAutoNextStart = true;
      } else if (activeRound.autoNextAt && now >= activeRound.autoNextAt) {
        roundNeedsAutoNextAdvance = true;
      }
    }
  }

  if (
    !needsAutoStart &&
    !voteNeedsTransition &&
    !roundNeedsReveal &&
    !roundNeedsAutoNextStart &&
    !roundNeedsAutoNextAdvance
  ) {
    return;
  }

  tickLocks.add(roomCode);
  try {
    if (needsAutoStart) {
      await updateDoc(doc(db, 'rooms', roomCode), {
        status: 'playing',
        startedAt: room.autoStartAt,
        autoStartAt: null,
      });
    }

    if (voteNeedsTransition && activeVote && voteOutcome) {
      await updateDoc(doc(db, 'rooms', roomCode, 'votes', activeVote.id), {
        status: voteOutcome,
      });
      await updateDoc(
        doc(db, 'rooms', roomCode),
        voteOutcome === 'passed'
          ? { status: 'ended', endedAt: now, activeVoteId: null }
          : { activeVoteId: null },
      );
    }

    if (roundNeedsReveal && activeRound) {
      await updateDoc(doc(db, 'rooms', roomCode, 'rounds', activeRound.id), {
        status: 'revealed',
        revealedAt: roundNeedsReveal === 'timeout' ? activeRound.deadlineAt : now,
        revealReason: roundNeedsReveal,
        autoNextAt:
          roundNeedsReveal === 'all_answered' && room.autoNextEnabled
            ? now + AUTO_NEXT_PAUSE_MS
            : null,
      });
    }

    if (roundNeedsAutoNextStart && activeRound) {
      await updateDoc(doc(db, 'rooms', roomCode, 'rounds', activeRound.id), {
        autoNextAt: now + AUTO_NEXT_PAUSE_MS,
      });
    }

    if (roundNeedsAutoNextAdvance && activeRound) {
      await triggerAutoNextRound(roomCode, activeRound.id);
    }
  } catch (err) {
    console.warn('[Midnight] Timer sync deferred:', err);
  } finally {
    tickLocks.delete(roomCode);
  }
}

// ==================== VIEW BUILDERS ====================

function buildRevealedAnswers(
  playersForMissing: PlayerDoc[],
  answers: AnswerDoc[],
  reactions: ReactionDoc[],
  viewerPlayerId: string | null,
): SanitizedAnswer[] {
  const activePlayers = playersForMissing.filter((p) => !p.isDeleted);
  const answerByPlayer = new Map<string, AnswerDoc>();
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

  const rows: SanitizedAnswer[] = [];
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

export function subscribeToPlayerRoom(
  roomCode: string,
  playerId: string,
  onState: (state: PlayerSessionState | null) => void,
  onError: (message: string) => void,
): Unsubscribe {
  let room: RoomDoc | null = null;
  let players: PlayerDoc[] = [];
  let rounds: RoundDoc[] = [];
  let answers: AnswerDoc[] = [];
  let reactions: ReactionDoc[] = [];
  let chat: ChatMessageDoc[] = [];
  let votes: EndVoteDoc[] = [];
  let roomLoaded = false;
  let playersLoaded = false;

  const emit = () => {
    if (!roomLoaded || !playersLoaded) return;
    if (!room) {
      onError('الغرفة غير موجودة.');
      return;
    }
    const currentRoom = room;

    const me = players.find((p) => p.id === playerId) ?? null;
    if (!me || me.isDeleted) {
      onError('الجلسة انتهت أو تم إخراجك من الغرفة.');
      return;
    }

    const activePlayers = players
      .filter((p) => !p.isDeleted)
      .sort((a, b) => a.joinedAt - b.joinedAt);

    const visibleRounds = rounds
      .filter((r) => r.status !== 'draft')
      .sort((a, b) => a.roundNumber - b.roundNumber);

    const activeRound = currentRoom.activeRoundId
      ? visibleRounds.find((r) => r.id === currentRoom.activeRoundId) ?? null
      : null;

    const formatRound = (round: RoundDoc): SanitizedRound => {
      const roundAnswers = answers
        .filter((a) => a.roundId === round.id)
        .sort((a, b) => a.submittedAt - b.submittedAt);
      const roundReactions = reactions.filter((r) => r.roundId === round.id);
      const myAns = roundAnswers.find((a) => a.playerId === playerId) ?? null;
      const activeIds = new Set(activePlayers.map((p) => p.id));

      return {
        id: round.id,
        roundNumber: round.roundNumber,
        question: round.question,
        category: round.category,
        source: round.source,
        status: round.status,
        publishedAt: round.publishedAt,
        deadlineAt: round.deadlineAt,
        revealedAt: round.revealedAt,
        revealReason: round.revealReason,
        autoNextAt: round.autoNextAt,
        answeredCount: roundAnswers.filter((a) => activeIds.has(a.playerId)).length,
        totalActivePlayers: activePlayers.length,
        myAnswer: myAns?.text ?? null,
        answers:
          round.status === 'revealed'
            ? buildRevealedAnswers(players, roundAnswers, roundReactions, playerId)
            : [],
      };
    };

    let activeVoteView: ActiveVote | null = null;
    if (currentRoom.activeVoteId) {
      const vote = votes.find((v) => v.id === currentRoom.activeVoteId);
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

    onState({
      session: currentRoom,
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
          ? answers.some((a) => a.roundId === activeRound.id && a.playerId === p.id)
          : false,
      })),
      currentRound: activeRound ? formatRound(activeRound) : null,
      archiveRounds: visibleRounds
        .filter((r) => r.status === 'revealed')
        .sort((a, b) => b.roundNumber - a.roundNumber)
        .map(formatRound),
      activeVote: activeVoteView,
      chat: chat.slice().sort((a, b) => a.createdAt - b.createdAt),
    });

    void evaluateRoomTimers(roomCode, currentRoom, players, rounds, answers, votes);
  };

  const unsubs: Unsubscribe[] = [
    onSnapshot(
      doc(db, 'rooms', roomCode),
      (snap) => {
        room = snap.exists() ? (snap.data() as RoomDoc) : null;
        roomLoaded = true;
        emit();
      },
      (err) => handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}`),
    ),
    onSnapshot(
      collection(db, 'rooms', roomCode, 'players'),
      (snap) => {
        players = snap.docs.map((d) => d.data() as PlayerDoc);
        playersLoaded = true;
        emit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/players`),
    ),
    onSnapshot(
      collection(db, 'rooms', roomCode, 'rounds'),
      (snap) => {
        rounds = snap.docs.map((d) => d.data() as RoundDoc);
        emit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/rounds`),
    ),
    onSnapshot(
      collection(db, 'rooms', roomCode, 'answers'),
      (snap) => {
        answers = snap.docs.map((d) => d.data() as AnswerDoc);
        emit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/answers`),
    ),
    onSnapshot(
      collection(db, 'rooms', roomCode, 'reactions'),
      (snap) => {
        reactions = snap.docs.map((d) => d.data() as ReactionDoc);
        emit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/reactions`),
    ),
    onSnapshot(
      collection(db, 'rooms', roomCode, 'chat'),
      (snap) => {
        chat = snap.docs.map((d) => d.data() as ChatMessageDoc);
        emit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/chat`),
    ),
    onSnapshot(
      collection(db, 'rooms', roomCode, 'votes'),
      (snap) => {
        votes = snap.docs.map((d) => d.data() as EndVoteDoc);
        emit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/votes`),
    ),
  ];

  // Periodic local timer sweep for countdown completions (auto-start, 6m timeout, 30s auto-next)
  const interval = setInterval(() => {
    if (roomLoaded && playersLoaded && room) {
      void evaluateRoomTimers(roomCode, room, players, rounds, answers, votes);
    }
  }, 1500);

  return () => {
    clearInterval(interval);
    unsubs.forEach((u) => u());
  };
}

// ==================== PLAYER ACTIONS ====================

export async function submitAnswer(
  roomCode: string,
  roundId: string,
  playerId: string,
  username: string,
  rawText: string,
): Promise<void> {
  const text = rawText.trim();
  if (text.length < 1 || text.length > 500) {
    throw new Error('اكتب إجابة واضحة (من 1 إلى 500 حرف).');
  }

  const answerId = `${roundId}_${playerId}`;
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomCode);
    const roundRef = doc(db, 'rooms', roomCode, 'rounds', roundId);
    const ansRef = doc(db, 'rooms', roomCode, 'answers', answerId);

    const [roomSnap, roundSnap, ansSnap] = await Promise.all([
      tx.get(roomRef),
      tx.get(roundRef),
      tx.get(ansRef),
    ]);

    if (!roomSnap.exists() || !roundSnap.exists()) {
      throw new Error('الجولة غير موجودة.');
    }
    const room = roomSnap.data() as RoomDoc;
    const round = roundSnap.data() as RoundDoc;

    if (room.status !== 'playing' || room.activeRoundId !== roundId) {
      throw new Error('الجولة دي انتهت بالفعل.');
    }
    if (round.status === 'draft') {
      throw new Error('السؤال لسه متاحش.');
    }
    if (round.status === 'revealed' && round.revealReason !== 'timeout') {
      throw new Error('الإجابات ظهرت بالفعل في الجولة دي.');
    }
    if (ansSnap.exists()) {
      throw new Error('أنت جاوبت بالفعل على السؤال ده ومفيش تعديل.');
    }

    const isLate = round.status === 'revealed';
    const newAnswer: AnswerDoc = {
      id: answerId,
      roomCode,
      roundId,
      playerId,
      username,
      text,
      submittedAt: now,
      isLate,
    };

    tx.set(ansRef, newAnswer);

    if (round.status === 'active' && !round.deadlineAt) {
      tx.update(roundRef, { deadlineAt: now + ROUND_DURATION_MS });
    }
  });

  // Check immediately if all active players have answered
  const [roomSnap, roundSnap, playersSnap, answersSnap] = await Promise.all([
    getDoc(doc(db, 'rooms', roomCode)),
    getDoc(doc(db, 'rooms', roomCode, 'rounds', roundId)),
    getDocs(collection(db, 'rooms', roomCode, 'players')),
    getDocs(query(collection(db, 'rooms', roomCode, 'answers'), where('roundId', '==', roundId))),
  ]);

  if (roomSnap.exists() && roundSnap.exists()) {
    const room = roomSnap.data() as RoomDoc;
    const round = roundSnap.data() as RoundDoc;
    const activePlayers = playersSnap.docs
      .map((d) => d.data() as PlayerDoc)
      .filter((p) => !p.isDeleted);
    const answeredIds = new Set(answersSnap.docs.map((d) => (d.data() as AnswerDoc).playerId));
    const allAnswered = activePlayers.length > 0 && activePlayers.every((p) => answeredIds.has(p.id));

    if (allAnswered && round.status === 'active') {
      await updateDoc(doc(db, 'rooms', roomCode, 'rounds', roundId), {
        status: 'revealed',
        revealedAt: Date.now(),
        revealReason: 'all_answered',
        autoNextAt: room.autoNextEnabled ? Date.now() + AUTO_NEXT_PAUSE_MS : null,
      });
    } else if (allAnswered && round.status === 'revealed' && round.revealReason === 'timeout' && room.autoNextEnabled && !round.autoNextAt) {
      await updateDoc(doc(db, 'rooms', roomCode, 'rounds', roundId), {
        autoNextAt: Date.now() + AUTO_NEXT_PAUSE_MS,
      });
    }
  }
}

export async function toggleReaction(
  roomCode: string,
  roundId: string,
  answerId: string,
  playerId: string,
  emoji: ReactionEmoji,
): Promise<void> {
  const reactionId = `${answerId}_${playerId}`;
  const ref = doc(db, 'rooms', roomCode, 'reactions', reactionId);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const prev = snap.data() as ReactionDoc;
    if (prev.emoji === emoji) {
      await deleteDoc(ref);
    } else {
      await updateDoc(ref, { emoji, createdAt: Date.now() });
    }
  } else {
    const rec: ReactionDoc = {
      id: reactionId,
      roomCode,
      roundId,
      answerId,
      playerId,
      emoji,
      createdAt: Date.now(),
    };
    await setDoc(ref, rec);
  }
}

export async function sendChatMessage(
  roomCode: string,
  playerId: string,
  username: string,
  rawText: string,
): Promise<void> {
  const text = rawText.trim();
  if (text.length < 1 || text.length > 500) {
    throw new Error('الرسالة لازم تكون بين 1 و500 حرف.');
  }
  const playerSnap = await getDoc(doc(db, 'rooms', roomCode, 'players', playerId));
  if (!playerSnap.exists() || (playerSnap.data() as PlayerDoc).isDeleted) {
    throw new Error('غير مصرح لك بالإرسال.');
  }
  if ((playerSnap.data() as PlayerDoc).isMuted) {
    throw new Error('تم كتمك من الشات بواسطة الأدمن.');
  }

  const msgId = generateId('msg');
  const msg: ChatMessageDoc = {
    id: msgId,
    roomCode,
    playerId,
    username,
    text,
    createdAt: Date.now(),
  };
  await setDoc(doc(db, 'rooms', roomCode, 'chat', msgId), msg);
}

export async function startEndVote(
  roomCode: string,
  playerId: string,
  username: string,
): Promise<void> {
  const now = Date.now();
  const voteId = generateId('vot');

  await runTransaction(db, async (tx) => {
    const roomRef = doc(db, 'rooms', roomCode);
    const playerRef = doc(db, 'rooms', roomCode, 'players', playerId);
    const [roomSnap, playerSnap] = await Promise.all([tx.get(roomRef), tx.get(playerRef)]);
    if (!roomSnap.exists() || !playerSnap.exists()) throw new Error('الغرفة غير موجودة.');

    const room = roomSnap.data() as RoomDoc;
    const player = playerSnap.data() as PlayerDoc;
    if (room.status === 'ended') throw new Error('الجلسة انتهت بالفعل.');
    if (room.activeVoteId) throw new Error('في تصويت شغال حالياً بالفعل.');

    if (player.lastVoteRequestedAt && now < player.lastVoteRequestedAt + VOTE_COOLDOWN_MS) {
      const secs = Math.ceil((player.lastVoteRequestedAt + VOTE_COOLDOWN_MS - now) / 1000);
      throw new Error(`استنى ${secs} ثانية قبل ما تطلب إنهاء تاني.`);
    }

    const vote: EndVoteDoc = {
      id: voteId,
      roomCode,
      requesterId: playerId,
      requesterName: username,
      status: 'active',
      votes: { [playerId]: 'yes' },
      createdAt: now,
      expiresAt: now + VOTE_DURATION_MS,
    };

    tx.set(doc(db, 'rooms', roomCode, 'votes', voteId), vote);
    tx.update(playerRef, { lastVoteRequestedAt: now });
    tx.update(roomRef, { activeVoteId: voteId });
  });
}

export async function castEndVote(
  roomCode: string,
  voteId: string,
  playerId: string,
  choice: VoteChoice,
): Promise<void> {
  await runTransaction(db, async (tx) => {
    const voteRef = doc(db, 'rooms', roomCode, 'votes', voteId);
    const snap = await tx.get(voteRef);
    if (!snap.exists()) throw new Error('التصويت غير موجود.');
    const vote = snap.data() as EndVoteDoc;
    if (vote.status !== 'active') throw new Error('التصويت انتهى بالفعل.');
    if (vote.votes[playerId]) throw new Error('أنت صوّتت بالفعل في الطلب ده.');

    tx.update(voteRef, {
      [`votes.${playerId}`]: choice,
    });
  });
}

// ==================== ADMIN REALTIME & ACTIONS ====================

export function subscribeToRoomsList(
  onRooms: (rooms: AdminSessionSummary[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'rooms'), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    async (snap) => {
      const baseRooms = snap.docs.map((d) => d.data() as RoomDoc);
      const summaries = await Promise.all(
        baseRooms.map(async (r) => {
          try {
            const [pSnap, rSnap] = await Promise.all([
              getDocs(collection(db, 'rooms', r.code, 'players')),
              getDocs(collection(db, 'rooms', r.code, 'rounds')),
            ]);
            return {
              ...r,
              playerCount: pSnap.docs.filter((d) => !(d.data() as PlayerDoc).isDeleted).length,
              roundCount: rSnap.docs.filter((d) => (d.data() as RoundDoc).status !== 'draft').length,
            };
          } catch {
            return { ...r, playerCount: 0, roundCount: 0 };
          }
        }),
      );
      onRooms(summaries);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'rooms'),
  );
}

export function subscribeToAdminRoom(
  roomCode: string,
  onDetail: (detail: AdminSessionDetail | null) => void,
): Unsubscribe {
  let room: RoomDoc | null = null;
  let players: PlayerDoc[] = [];
  let rounds: RoundDoc[] = [];
  let answers: AnswerDoc[] = [];
  let reactions: ReactionDoc[] = [];
  let chat: ChatMessageDoc[] = [];
  let votes: EndVoteDoc[] = [];
  let loaded = false;

  const emit = () => {
    if (!loaded) return;
    if (!room) {
      onDetail(null);
      return;
    }

    const activePlayers = players
      .filter((p) => !p.isDeleted)
      .sort((a, b) => a.joinedAt - b.joinedAt);

    const formattedRounds = rounds
      .slice()
      .sort((a, b) => b.roundNumber - a.roundNumber)
      .map((round) => {
        const roundAnswers = answers
          .filter((a) => a.roundId === round.id)
          .sort((a, b) => a.submittedAt - b.submittedAt);
        const roundReactions = reactions.filter((r) => r.roundId === round.id);

        return {
          ...round,
          answeredCount: roundAnswers.length,
          totalActivePlayers: activePlayers.length,
          answers: buildRevealedAnswers(
            round.status === 'revealed' ? players : [],
            roundAnswers,
            roundReactions,
            null,
          ),
        };
      });

    onDetail({
      session: room,
      players: activePlayers,
      rounds: formattedRounds,
      chat: chat.slice().sort((a, b) => a.createdAt - b.createdAt),
    });

    void evaluateRoomTimers(roomCode, room, players, rounds, answers, votes);
  };

  const unsubs: Unsubscribe[] = [
    onSnapshot(doc(db, 'rooms', roomCode), (snap) => {
      room = snap.exists() ? (snap.data() as RoomDoc) : null;
      loaded = true;
      emit();
    }),
    onSnapshot(collection(db, 'rooms', roomCode, 'players'), (snap) => {
      players = snap.docs.map((d) => d.data() as PlayerDoc);
      emit();
    }),
    onSnapshot(collection(db, 'rooms', roomCode, 'rounds'), (snap) => {
      rounds = snap.docs.map((d) => d.data() as RoundDoc);
      emit();
    }),
    onSnapshot(collection(db, 'rooms', roomCode, 'answers'), (snap) => {
      answers = snap.docs.map((d) => d.data() as AnswerDoc);
      emit();
    }),
    onSnapshot(collection(db, 'rooms', roomCode, 'reactions'), (snap) => {
      reactions = snap.docs.map((d) => d.data() as ReactionDoc);
      emit();
    }),
    onSnapshot(collection(db, 'rooms', roomCode, 'chat'), (snap) => {
      chat = snap.docs.map((d) => d.data() as ChatMessageDoc);
      emit();
    }),
    onSnapshot(collection(db, 'rooms', roomCode, 'votes'), (snap) => {
      votes = snap.docs.map((d) => d.data() as EndVoteDoc);
      emit();
    }),
  ];

  return () => unsubs.forEach((u) => u());
}

export async function createRoom(options: {
  autoStartCount: number | null;
  autoNextEnabled: boolean;
}): Promise<RoomDoc> {
  if (
    options.autoStartCount !== null &&
    (!Number.isInteger(options.autoStartCount) || options.autoStartCount < 2 || options.autoStartCount > 50)
  ) {
    throw new Error('عدد اللاعبين للبدء التلقائي لازم يكون بين 2 و50.');
  }

  let code = generateRoomCode();
  for (let i = 0; i < 8; i += 1) {
    const snap = await getDoc(doc(db, 'rooms', code));
    if (!snap.exists()) break;
    code = generateRoomCode();
  }

  const room: RoomDoc = {
    code,
    status: 'lobby',
    autoStartCount: options.autoStartCount,
    autoStartAt: null,
    autoNextEnabled: options.autoNextEnabled,
    createdAt: Date.now(),
    startedAt: null,
    endedAt: null,
    activeRoundId: null,
    activeVoteId: null,
  };

  try {
    await setDoc(doc(db, 'rooms', code), room);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rooms/${code}`);
  }
  return room;
}

export async function startRoom(roomCode: string): Promise<void> {
  const snap = await getDoc(doc(db, 'rooms', roomCode));
  if (!snap.exists()) throw new Error('الجلسة غير موجودة.');
  const room = snap.data() as RoomDoc;
  if (room.status === 'ended') throw new Error('الجلسة انتهت بالفعل.');
  await updateDoc(doc(db, 'rooms', roomCode), {
    status: 'playing',
    startedAt: room.startedAt ?? Date.now(),
    autoStartAt: null,
  });
}

export async function endRoom(roomCode: string): Promise<void> {
  await updateDoc(doc(db, 'rooms', roomCode), {
    status: 'ended',
    endedAt: Date.now(),
    activeVoteId: null,
  });
}

export async function updateRoomSettings(
  roomCode: string,
  settings: { autoNextEnabled?: boolean; autoStartCount?: number | null },
): Promise<void> {
  await updateDoc(doc(db, 'rooms', roomCode), settings);
}

export async function generateBankDraftRound(
  roomCode: string,
  category: QuestionCategory | 'all',
  existingDraftId?: string,
  onlyCustom = false,
): Promise<void> {
  const [roundsSnap, customQuestions] = await Promise.all([
    getDocs(collection(db, 'rooms', roomCode, 'rounds')),
    fetchCustomQuestions(),
  ]);
  const rounds = roundsSnap.docs.map((d) => d.data() as RoundDoc);
  const usedQuestions = rounds.map((r) => r.question);
  const picked = pickNextQuestion(usedQuestions, category, customQuestions, onlyCustom);

  if (existingDraftId) {
    const target = rounds.find((r) => r.id === existingDraftId);
    if (target && target.status === 'draft') {
      await updateDoc(doc(db, 'rooms', roomCode, 'rounds', existingDraftId), {
        question: picked.text,
        category: picked.category,
        source: picked.isCustom ? 'custom' : 'bank',
      });
      return;
    }
  }

  const nextNum = rounds.reduce((m, r) => Math.max(m, r.roundNumber), 0) + 1;
  const roundId = generateId('rnd');
  const draft: RoundDoc = {
    id: roundId,
    roomCode,
    roundNumber: nextNum,
    question: picked.text,
    category: picked.category,
    source: picked.isCustom ? 'custom' : 'bank',
    status: 'draft',
    createdAt: Date.now(),
    publishedAt: null,
    deadlineAt: null,
    revealedAt: null,
    revealReason: null,
    autoNextAt: null,
  };
  await setDoc(doc(db, 'rooms', roomCode, 'rounds', roundId), draft);
}

export async function createCustomRound(
  roomCode: string,
  rawQuestion: string,
  publishNow: boolean,
): Promise<void> {
  const question = rawQuestion.trim();
  if (question.length < 3 || question.length > 400) {
    throw new Error('نص السؤال لازم يكون بين 3 و400 حرف.');
  }

  const [roomSnap, roundsSnap] = await Promise.all([
    getDoc(doc(db, 'rooms', roomCode)),
    getDocs(collection(db, 'rooms', roomCode, 'rounds')),
  ]);
  if (!roomSnap.exists()) throw new Error('الجلسة غير موجودة.');
  const room = roomSnap.data() as RoomDoc;
  if (room.status === 'ended') throw new Error('الجلسة انتهت بالفعل.');

  const rounds = roundsSnap.docs.map((d) => d.data() as RoundDoc);
  if (rounds.some((r) => r.question.trim() === question)) {
    throw new Error('السؤال ده اتسأل قبل كده في نفس الجلسة.');
  }

  const now = Date.now();
  const nextNum = rounds.reduce((m, r) => Math.max(m, r.roundNumber), 0) + 1;
  const roundId = generateId('rnd');
  const round: RoundDoc = {
    id: roundId,
    roomCode,
    roundNumber: nextNum,
    question,
    category: 'custom',
    source: 'custom',
    status: publishNow ? 'active' : 'draft',
    createdAt: now,
    publishedAt: publishNow ? now : null,
    deadlineAt: null,
    revealedAt: null,
    revealReason: null,
    autoNextAt: null,
  };

  await setDoc(doc(db, 'rooms', roomCode, 'rounds', roundId), round);

  if (publishNow) {
    await updateDoc(doc(db, 'rooms', roomCode), {
      ...(room.status === 'lobby'
        ? { status: 'playing', startedAt: room.startedAt ?? now, autoStartAt: null }
        : {}),
      activeRoundId: roundId,
    });
  }
}

export async function updateOrPublishRound(
  roomCode: string,
  roundId: string,
  updates: { question?: string; publish?: boolean; revealNow?: boolean },
): Promise<void> {
  const [roomSnap, roundSnap] = await Promise.all([
    getDoc(doc(db, 'rooms', roomCode)),
    getDoc(doc(db, 'rooms', roomCode, 'rounds', roundId)),
  ]);
  if (!roomSnap.exists() || !roundSnap.exists()) throw new Error('الجولة غير موجودة.');
  const room = roomSnap.data() as RoomDoc;
  const round = roundSnap.data() as RoundDoc;

  const patch: Partial<RoundDoc> = {};
  if (updates.question !== undefined) {
    const q = updates.question.trim();
    if (q.length < 3 || q.length > 400) {
      throw new Error('نص السؤال لازم يكون بين 3 و400 حرف.');
    }
    patch.question = q;
  }

  const now = Date.now();
  if (updates.publish && round.status === 'draft') {
    patch.status = 'active';
    patch.publishedAt = now;
    await updateDoc(doc(db, 'rooms', roomCode), {
      ...(room.status === 'lobby'
        ? { status: 'playing', startedAt: room.startedAt ?? now, autoStartAt: null }
        : {}),
      activeRoundId: roundId,
    });
  }

  if (updates.revealNow && round.status === 'active') {
    patch.status = 'revealed';
    patch.revealedAt = now;
    patch.revealReason = 'admin';
    patch.autoNextAt = null;
  }

  if (Object.keys(patch).length > 0) {
    await updateDoc(doc(db, 'rooms', roomCode, 'rounds', roundId), patch);
  }
}

export async function adminDeleteAnswer(roomCode: string, answerId: string): Promise<void> {
  await deleteDoc(doc(db, 'rooms', roomCode, 'answers', answerId));
}

export async function adminDeleteChatMessage(roomCode: string, messageId: string): Promise<void> {
  await deleteDoc(doc(db, 'rooms', roomCode, 'chat', messageId));
}

export async function adminTogglePlayerMute(
  roomCode: string,
  playerId: string,
  muted: boolean,
): Promise<void> {
  await updateDoc(doc(db, 'rooms', roomCode, 'players', playerId), { isMuted: muted });
}

export async function adminResetPlayerCode(roomCode: string, playerId: string): Promise<string> {
  const newCode = generateReturnCode();
  await updateDoc(doc(db, 'rooms', roomCode, 'players', playerId), { returnCode: newCode });
  return newCode;
}

export async function adminDeletePlayer(roomCode: string, playerId: string): Promise<void> {
  await updateDoc(doc(db, 'rooms', roomCode, 'players', playerId), { isDeleted: true });
}

// ==================== DAILY CUSTOM QUESTION BANK (FIRESTORE) ====================

export async function fetchCustomQuestions(): Promise<Array<QuestionBankItem & CustomQuestionDoc>> {
  try {
    const q = query(collection(db, 'custom_questions'), orderBy('createdAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CustomQuestionDoc);
  } catch {
    return [];
  }
}

export function subscribeToCustomQuestions(
  onQuestions: (questions: CustomQuestionDoc[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'custom_questions'), orderBy('createdAt', 'desc'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      onQuestions(snap.docs.map((d) => d.data() as CustomQuestionDoc));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'custom_questions'),
  );
}

export async function addCustomBankQuestion(
  rawText: string,
  category: QuestionCategory,
): Promise<CustomQuestionDoc> {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (text.length < 3 || text.length > 400) {
    throw new Error('نص السؤال لازم يكون بين 3 و400 حرف.');
  }

  const existing = await fetchCustomQuestions();
  if (existing.some((item) => item.text.toLowerCase() === text.toLowerCase())) {
    throw new Error('السؤال ده موجود بالفعل في بنك أسئلتك.');
  }

  const now = Date.now();
  const id = generateId('cq');
  const item: CustomQuestionDoc = {
    id,
    text,
    category,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(db, 'custom_questions', id), item);
  return item;
}

export async function addBulkCustomBankQuestions(
  rawLines: string,
  category: QuestionCategory,
): Promise<{ added: number; skipped: number }> {
  const lines = rawLines
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)-])\s*/, '').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 3);

  if (lines.length === 0) {
    throw new Error('اكتب سؤال واحد على الأقل (كل سؤال في سطر، بين 3 و400 حرف).');
  }

  const existing = await fetchCustomQuestions();
  const seen = new Set(existing.map((q) => q.text.toLowerCase()));

  let added = 0;
  let skipped = 0;
  const baseTime = Date.now();

  for (let i = 0; i < lines.length; i += 1) {
    const text = lines[i];
    if (text.length > 400 || seen.has(text.toLowerCase())) {
      skipped += 1;
      continue;
    }
    seen.add(text.toLowerCase());
    const id = generateId('cq');
    const item: CustomQuestionDoc = {
      id,
      text,
      category,
      createdAt: baseTime + i,
      updatedAt: baseTime + i,
    };
    await setDoc(doc(db, 'custom_questions', id), item);
    added += 1;
  }

  return { added, skipped };
}

export async function updateCustomBankQuestion(
  id: string,
  rawText: string,
  category: QuestionCategory,
): Promise<void> {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (text.length < 3 || text.length > 400) {
    throw new Error('نص السؤال لازم يكون بين 3 و400 حرف.');
  }
  await updateDoc(doc(db, 'custom_questions', id), {
    text,
    category,
    updatedAt: Date.now(),
  });
}

export async function deleteCustomBankQuestion(id: string): Promise<void> {
  await deleteDoc(doc(db, 'custom_questions', id));
}

