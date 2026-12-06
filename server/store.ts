/**
 * Persistence layer for Midnight (نص الليل).
 * Primary backend: Google Cloud Firestore via firebase-admin (using firebase-applet-config.json).
 * Automatic fallback: Local atomic JSON store (./data/midnight-db.json) when Firestore IAM
 * is not yet granted in the current environment, so all features work out of the box.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { DEFAULT_ADMIN_PASSWORD_HASH, DEFAULT_ADMIN_USERNAME } from './crypto.ts';
import type {
  AdminConfigRecord,
  AnswerRecord,
  ChatMessageRecord,
  EndVoteRecord,
  PlayerRecord,
  ReactionRecord,
  RoundRecord,
  SessionRecord,
} from './types.ts';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

interface LocalSessionBucket {
  session: SessionRecord;
  players: Record<string, PlayerRecord>;
  rounds: Record<string, RoundRecord>;
  answers: Record<string, AnswerRecord>;
  reactions: Record<string, ReactionRecord>;
  chat: Record<string, ChatMessageRecord>;
  votes: Record<string, EndVoteRecord>;
}

interface LocalDatabase {
  admin: AdminConfigRecord;
  sessions: Record<string, LocalSessionBucket>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'midnight-db.json');

let firestoreDb: Firestore | null = null;
let useFirestore = false;
let initialized = false;

let localDb: LocalDatabase = {
  admin: {
    username: DEFAULT_ADMIN_USERNAME,
    passwordHash: DEFAULT_ADMIN_PASSWORD_HASH,
    signingSecret: process.env.SESSION_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex'),
    updatedAt: Date.now(),
  },
  sessions: {},
};

function loadLocalDbFromDisk(): void {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
      if (parsed && parsed.admin && parsed.sessions) {
        localDb = {
          admin: {
            username: parsed.admin.username || DEFAULT_ADMIN_USERNAME,
            passwordHash: parsed.admin.passwordHash || DEFAULT_ADMIN_PASSWORD_HASH,
            signingSecret:
              process.env.SESSION_SIGNING_SECRET?.trim() ||
              parsed.admin.signingSecret ||
              crypto.randomBytes(32).toString('hex'),
            updatedAt: parsed.admin.updatedAt || Date.now(),
          },
          sessions: parsed.sessions,
        };
      }
    } else {
      persistLocalDbToDisk();
    }
  } catch (err) {
    console.warn('[Store] Failed to load local store, starting fresh:', err);
  }
}

function persistLocalDbToDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(localDb, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.warn('[Store] Failed to persist local DB:', err);
  }
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function initStore(): Promise<void> {
  if (initialized) return;
  initialized = true;

  loadLocalDbFromDisk();

  const fbConfig = loadFirebaseConfig();
  if (!fbConfig?.projectId) {
    console.log('[Store] firebase-applet-config.json not configured; using local persistent store.');
    return;
  }

  try {
    const app = getApps().length ? getApp() : initializeApp({ projectId: fbConfig.projectId });
    const db =
      fbConfig.firestoreDatabaseId && fbConfig.firestoreDatabaseId !== '(default)'
        ? getFirestore(app, fbConfig.firestoreDatabaseId)
        : getFirestore(app);

    // Probe Firestore connectivity & IAM permission once on boot
    const adminRef = db.collection('midnight_meta').doc('admin');
    const snap = await adminRef.get();
    firestoreDb = db;
    useFirestore = true;

    if (!snap.exists) {
      await adminRef.set(localDb.admin);
    } else {
      const remoteAdmin = snap.data() as AdminConfigRecord;
      if (process.env.SESSION_SIGNING_SECRET?.trim()) {
        remoteAdmin.signingSecret = process.env.SESSION_SIGNING_SECRET.trim();
      }
      localDb.admin = remoteAdmin;
    }
    console.log('[Store] Connected to Firestore successfully.');
  } catch (err) {
    useFirestore = false;
    firestoreDb = null;
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[Store] Firestore server access unavailable in this runtime (${msg}). Using local persistent store.`,
    );
  }
}

function sessionDoc(code: string) {
  if (!firestoreDb) throw new Error('Firestore not initialized');
  return firestoreDb.collection('midnight_sessions').doc(code);
}

export async function getAdminConfig(): Promise<AdminConfigRecord> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await firestoreDb.collection('midnight_meta').doc('admin').get();
    if (snap.exists) {
      const data = snap.data() as AdminConfigRecord;
      if (process.env.SESSION_SIGNING_SECRET?.trim()) {
        data.signingSecret = process.env.SESSION_SIGNING_SECRET.trim();
      }
      return data;
    }
  }
  return localDb.admin;
}

export async function saveAdminConfig(config: AdminConfigRecord): Promise<void> {
  await initStore();
  localDb.admin = config;
  if (useFirestore && firestoreDb) {
    await firestoreDb.collection('midnight_meta').doc('admin').set(config);
  } else {
    persistLocalDbToDisk();
  }
}

export async function listSessions(): Promise<SessionRecord[]> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await firestoreDb
      .collection('midnight_sessions')
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();
    return snap.docs.map((d) => d.data() as SessionRecord);
  }
  return Object.values(localDb.sessions)
    .map((b) => b.session)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function getSession(code: string): Promise<SessionRecord | null> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await sessionDoc(code).get();
    return snap.exists ? (snap.data() as SessionRecord) : null;
  }
  return localDb.sessions[code]?.session ?? null;
}

export async function saveSession(session: SessionRecord): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(session.code).set(session);
    return;
  }
  if (!localDb.sessions[session.code]) {
    localDb.sessions[session.code] = {
      session,
      players: {},
      rounds: {},
      answers: {},
      reactions: {},
      chat: {},
      votes: {},
    };
  } else {
    localDb.sessions[session.code].session = session;
  }
  persistLocalDbToDisk();
}

export async function listPlayers(code: string): Promise<PlayerRecord[]> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await sessionDoc(code).collection('players').orderBy('joinedAt', 'asc').get();
    return snap.docs.map((d) => d.data() as PlayerRecord);
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return [];
  return Object.values(bucket.players).sort((a, b) => a.joinedAt - b.joinedAt);
}

export async function getPlayer(code: string, playerId: string): Promise<PlayerRecord | null> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await sessionDoc(code).collection('players').doc(playerId).get();
    return snap.exists ? (snap.data() as PlayerRecord) : null;
  }
  return localDb.sessions[code]?.players[playerId] ?? null;
}

export async function savePlayer(code: string, player: PlayerRecord): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('players').doc(player.id).set(player);
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  bucket.players[player.id] = player;
  persistLocalDbToDisk();
}

export async function listRounds(code: string): Promise<RoundRecord[]> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await sessionDoc(code).collection('rounds').orderBy('roundNumber', 'asc').get();
    return snap.docs.map((d) => d.data() as RoundRecord);
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return [];
  return Object.values(bucket.rounds).sort((a, b) => a.roundNumber - b.roundNumber);
}

export async function getRound(code: string, roundId: string): Promise<RoundRecord | null> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await sessionDoc(code).collection('rounds').doc(roundId).get();
    return snap.exists ? (snap.data() as RoundRecord) : null;
  }
  return localDb.sessions[code]?.rounds[roundId] ?? null;
}

export async function saveRound(code: string, round: RoundRecord): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('rounds').doc(round.id).set(round);
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  bucket.rounds[round.id] = round;
  persistLocalDbToDisk();
}

export async function listAnswers(code: string, roundId?: string): Promise<AnswerRecord[]> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const col = sessionDoc(code).collection('answers');
    const snap = roundId
      ? await col.where('roundId', '==', roundId).get()
      : await col.orderBy('submittedAt', 'asc').get();
    const rows = snap.docs.map((d) => d.data() as AnswerRecord);
    return rows.sort((a, b) => a.submittedAt - b.submittedAt);
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return [];
  return Object.values(bucket.answers)
    .filter((a) => !roundId || a.roundId === roundId)
    .sort((a, b) => a.submittedAt - b.submittedAt);
}

export async function saveAnswer(code: string, answer: AnswerRecord): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('answers').doc(answer.id).set(answer);
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  bucket.answers[answer.id] = answer;
  persistLocalDbToDisk();
}

export async function deleteAnswer(code: string, answerId: string): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('answers').doc(answerId).delete();
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  delete bucket.answers[answerId];
  // Clean up reactions tied to the deleted answer
  for (const [rId, reaction] of Object.entries(bucket.reactions)) {
    if (reaction.answerId === answerId) {
      delete bucket.reactions[rId];
    }
  }
  persistLocalDbToDisk();
}

export async function listReactions(code: string, roundId?: string): Promise<ReactionRecord[]> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const col = sessionDoc(code).collection('reactions');
    const snap = roundId ? await col.where('roundId', '==', roundId).get() : await col.get();
    return snap.docs.map((d) => d.data() as ReactionRecord);
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return [];
  return Object.values(bucket.reactions).filter((r) => !roundId || r.roundId === roundId);
}

export async function saveReaction(code: string, reaction: ReactionRecord): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('reactions').doc(reaction.id).set(reaction);
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  bucket.reactions[reaction.id] = reaction;
  persistLocalDbToDisk();
}

export async function deleteReaction(code: string, reactionId: string): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('reactions').doc(reactionId).delete();
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  delete bucket.reactions[reactionId];
  persistLocalDbToDisk();
}

export async function listChatMessages(code: string): Promise<ChatMessageRecord[]> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await sessionDoc(code).collection('chat').orderBy('createdAt', 'asc').get();
    return snap.docs.map((d) => d.data() as ChatMessageRecord);
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return [];
  return Object.values(bucket.chat).sort((a, b) => a.createdAt - b.createdAt);
}

export async function addChatMessage(code: string, msg: ChatMessageRecord): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('chat').doc(msg.id).set(msg);
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  bucket.chat[msg.id] = msg;
  persistLocalDbToDisk();
}

export async function deleteChatMessage(code: string, msgId: string): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('chat').doc(msgId).delete();
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  delete bucket.chat[msgId];
  persistLocalDbToDisk();
}

export async function listVotes(code: string): Promise<EndVoteRecord[]> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await sessionDoc(code).collection('votes').orderBy('createdAt', 'desc').get();
    return snap.docs.map((d) => d.data() as EndVoteRecord);
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return [];
  return Object.values(bucket.votes).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getVote(code: string, voteId: string): Promise<EndVoteRecord | null> {
  await initStore();
  if (useFirestore && firestoreDb) {
    const snap = await sessionDoc(code).collection('votes').doc(voteId).get();
    return snap.exists ? (snap.data() as EndVoteRecord) : null;
  }
  return localDb.sessions[code]?.votes[voteId] ?? null;
}

export async function saveVote(code: string, vote: EndVoteRecord): Promise<void> {
  await initStore();
  if (useFirestore && firestoreDb) {
    await sessionDoc(code).collection('votes').doc(vote.id).set(vote);
    return;
  }
  const bucket = localDb.sessions[code];
  if (!bucket) return;
  bucket.votes[vote.id] = vote;
  persistLocalDbToDisk();
}
