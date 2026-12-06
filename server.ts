/**
 * Express + Vite full-stack server for Midnight (نص الليل).
 * - Serves all authenticated game & admin REST APIs (/api/*)
 * - Enforces session isolation, answer secrecy prior to reveal, rate limits, and scrypt admin auth
 * - Mounts Vite middleware in development and serves dist/ static bundle in production
 */
import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  AttemptRateLimiter,
  encryptForAdmin,
  generateId,
  generateReturnCode,
  generateSessionCode,
  hashSecret,
  sha256,
  signToken,
  verifySecret,
  verifyToken,
} from './server/crypto.ts';
import { notifyAdminPlayerJoined } from './server/email.ts';
import {
  AUTO_START_COUNTDOWN_MS,
  ROUND_DURATION_MS,
  VOTE_COOLDOWN_MS,
  VOTE_DURATION_MS,
  buildAdminSessionDetail,
  buildPlayerSessionState,
  tickSessionState,
  triggerAutoNextRound,
} from './server/gameEngine.ts';
import { generateMidnightQuestion } from './server/gemini.ts';
import {
  addChatMessage,
  deleteAnswer,
  deleteChatMessage,
  getAdminConfig,
  getPlayer,
  getRound,
  getSession,
  getVote,
  initStore,
  listAnswers,
  listPlayers,
  listRounds,
  listSessions,
  listReactions,
  saveAdminConfig,
  saveAnswer,
  savePlayer,
  saveReaction,
  deleteReaction,
  saveRound,
  saveSession,
  saveVote,
} from './server/store.ts';
import type {
  AnswerRecord,
  ChatMessageRecord,
  EndVoteRecord,
  PlayerRecord,
  ReactionEmoji,
  RoundRecord,
  SessionRecord,
} from './server/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const PLAYER_COOKIE = 'midnight_player_token';
const ADMIN_COOKIE = 'midnight_admin_token';

const sessionCodeLimiter = new AttemptRateLimiter(5, 10 * 60 * 1000);
const returnCodeLimiter = new AttemptRateLimiter(5, 10 * 60 * 1000);
const adminLoginLimiter = new AttemptRateLimiter(8, 10 * 60 * 1000);

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  return false;
}

function setAuthCookie(req: Request, res: Response, name: string, value: string): void {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'Max-Age=2592000'];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearAuthCookie(req: Request, res: Response, name: string): void {
  const parts = [`${name}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function getDeviceKey(req: Request): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 80) : '';
  return sha256(`${ip}|${ua}`);
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

// CSRF guard for mutating API routes
function csrfCheck(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const hasBearer = Boolean(extractBearerToken(req));
  const hasCustomHeader = req.headers['x-requested-with'] === 'midnight-app';
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host && !hasBearer) {
        res.status(403).json({ error: 'طلب غير مصرح به (Origin mismatch).' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }
  } else if (!hasBearer && !hasCustomHeader) {
    res.status(403).json({ error: 'طلب غير مصرح به.' });
    return;
  }
  next();
}

async function resolveAdmin(req: Request): Promise<{ username: string } | null> {
  const adminCfg = await getAdminConfig();
  const cookies = parseCookies(req.headers.cookie);
  const token = extractBearerToken(req) || cookies[ADMIN_COOKIE];
  if (!token) return null;
  const payload = verifyToken(token, adminCfg.signingSecret);
  if (!payload || payload.role !== 'admin') return null;
  return { username: payload.username };
}

async function resolvePlayer(
  req: Request,
  expectedSessionCode?: string,
): Promise<{ player: PlayerRecord; sessionCode: string } | null> {
  const adminCfg = await getAdminConfig();
  const cookies = parseCookies(req.headers.cookie);
  const token = extractBearerToken(req) || cookies[PLAYER_COOKIE];
  if (!token) return null;
  const payload = verifyToken(token, adminCfg.signingSecret);
  if (!payload || payload.role !== 'player' || !payload.sessionCode || !payload.playerId) return null;
  if (expectedSessionCode && payload.sessionCode !== expectedSessionCode) return null;

  const player = await getPlayer(payload.sessionCode, payload.playerId);
  if (!player || player.isDeleted) return null;
  if (player.tokenHash !== sha256(token)) return null;

  return { player, sessionCode: payload.sessionCode };
}

function normalizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function formatArabicLockMinutes(seconds: number): string {
  const mins = Math.max(1, Math.ceil(seconds / 60));
  return `تم قفل المحاولات مؤقتاً لكثرة الأخطاء. جرب تاني بعد ${mins} دقيقة.`;
}

async function startServer() {
  await initStore();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', csrfCheck);

  // ==================== PLAYER AUTH & SESSION JOIN ====================

  app.get('/api/player/me', async (req, res) => {
    try {
      const auth = await resolvePlayer(req);
      if (!auth) {
        res.json({ authenticated: false });
        return;
      }
      const session = await tickSessionState(auth.sessionCode);
      if (!session) {
        clearAuthCookie(req, res, PLAYER_COOKIE);
        res.json({ authenticated: false });
        return;
      }
      res.json({
        authenticated: true,
        sessionCode: auth.sessionCode,
        playerId: auth.player.id,
        username: auth.player.username,
      });
    } catch (err) {
      res.status(500).json({ error: 'حصل خطأ في التحقق من الجلسة.' });
    }
  });

  app.post('/api/sessions/check', async (req, res) => {
    try {
      const deviceKey = `sc:${getDeviceKey(req)}`;
      const gate = sessionCodeLimiter.check(deviceKey);
      if (!gate.allowed) {
        res.status(429).json({ error: formatArabicLockMinutes(gate.retryAfterSeconds), locked: true });
        return;
      }

      const code = normalizeCode(req.body?.code);
      if (code.length !== 5) {
        const fail = sessionCodeLimiter.recordFailure(deviceKey);
        res.status(fail.locked ? 429 : 400).json({
          error: fail.locked
            ? formatArabicLockMinutes(fail.retryAfterSeconds)
            : `كود الجلسة لازم يكون 5 حروف/أرقام (متبقي ${fail.remainingAttempts} محاولات).`,
          remainingAttempts: fail.remainingAttempts,
          locked: fail.locked,
        });
        return;
      }

      const session = await tickSessionState(code);
      if (!session) {
        const fail = sessionCodeLimiter.recordFailure(deviceKey);
        res.status(fail.locked ? 429 : 404).json({
          error: fail.locked
            ? formatArabicLockMinutes(fail.retryAfterSeconds)
            : `كود الجلسة ده مش موجود (متبقي ${fail.remainingAttempts} محاولات).`,
          remainingAttempts: fail.remainingAttempts,
          locked: fail.locked,
        });
        return;
      }

      sessionCodeLimiter.clear(deviceKey);
      const players = (await listPlayers(code)).filter((p) => !p.isDeleted);
      res.json({
        valid: true,
        code: session.code,
        status: session.status,
        playerCount: players.length,
        autoStartCount: session.autoStartCount,
      });
    } catch (err) {
      res.status(500).json({ error: 'تعذر التحقق من كود الجلسة.' });
    }
  });

  app.post('/api/sessions/:code/join', async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      const session = await tickSessionState(code);
      if (!session) {
        res.status(404).json({ error: 'الجلسة غير موجودة.' });
        return;
      }

      const rawName = typeof req.body?.username === 'string' ? req.body.username.trim().replace(/\s+/g, ' ') : '';
      if (rawName.length < 2 || rawName.length > 24) {
        res.status(400).json({ error: 'اسم المستخدم لازم يكون بين حرفين و24 حرف.' });
        return;
      }
      const usernameLower = rawName.toLowerCase();
      if (usernameLower === 'mohamed') {
        res.status(400).json({ error: 'الاسم ده محجوز للمضيف، اختار اسم تاني.' });
        return;
      }

      const adminCfg = await getAdminConfig();
      const players = await listPlayers(code);
      const existing = players.find((p) => !p.isDeleted && p.usernameLower === usernameLower) ?? null;

      if (existing) {
        // Returning player on new device: require 4-digit return code
        const returnCode = typeof req.body?.returnCode === 'string' ? req.body.returnCode.trim() : '';
        if (!returnCode) {
          res.status(409).json({
            requiresReturnCode: true,
            error: 'الاسم ده موجود بالفعل في الجلسة. اكتب كود الرجوع المكون من 4 أرقام.',
          });
          return;
        }

        const lockKey = `rc:${getDeviceKey(req)}:${code}:${usernameLower}`;
        const gate = returnCodeLimiter.check(lockKey);
        if (!gate.allowed) {
          res.status(429).json({
            requiresReturnCode: true,
            locked: true,
            error: formatArabicLockMinutes(gate.retryAfterSeconds),
          });
          return;
        }

        if (!/^\d{4}$/.test(returnCode) || !verifySecret(returnCode, existing.returnCodeHash)) {
          const fail = returnCodeLimiter.recordFailure(lockKey);
          res.status(fail.locked ? 429 : 401).json({
            requiresReturnCode: true,
            locked: fail.locked,
            error: fail.locked
              ? formatArabicLockMinutes(fail.retryAfterSeconds)
              : `كود الرجوع غلط (متبقي ${fail.remainingAttempts} محاولات).`,
          });
          return;
        }

        returnCodeLimiter.clear(lockKey);
        const token = signToken(
          {
            role: 'player',
            sessionCode: code,
            playerId: existing.id,
            username: existing.username,
            jti: generateId('jti'),
            iat: Date.now(),
            exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
          },
          adminCfg.signingSecret,
        );
        existing.tokenHash = sha256(token);
        existing.lastSeenAt = Date.now();
        await savePlayer(code, existing);

        setAuthCookie(req, res, PLAYER_COOKIE, token);
        res.json({
          token,
          sessionCode: code,
          playerId: existing.id,
          username: existing.username,
          returnCode: null,
          isReturning: true,
        });
        return;
      }

      if (session.status === 'ended') {
        res.status(400).json({ error: 'الجلسة دي خلصت بالفعل، مينفعش تدخلها كلاعب جديد.' });
        return;
      }

      // New player joining this session
      const playerId = generateId('plr');
      const returnCode = generateReturnCode();
      const token = signToken(
        {
          role: 'player',
          sessionCode: code,
          playerId,
          username: rawName,
          jti: generateId('jti'),
          iat: Date.now(),
          exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
        },
        adminCfg.signingSecret,
      );

      const now = Date.now();
      const newPlayer: PlayerRecord = {
        id: playerId,
        sessionCode: code,
        username: rawName,
        usernameLower,
        returnCodeHash: hashSecret(returnCode),
        returnCodeEncrypted: encryptForAdmin(returnCode, adminCfg.signingSecret),
        tokenHash: sha256(token),
        isMuted: false,
        isDeleted: false,
        joinedAt: now,
        lastSeenAt: now,
        lastVoteRequestedAt: null,
      };
      await savePlayer(code, newPlayer);

      const activeCount = players.filter((p) => !p.isDeleted).length + 1;
      if (
        session.status === 'lobby' &&
        session.autoStartCount &&
        activeCount >= session.autoStartCount &&
        !session.autoStartAt
      ) {
        session.autoStartAt = now + AUTO_START_COUNTDOWN_MS;
        await saveSession(session);
      }

      // Optional EmailJS notification (non-blocking)
      void notifyAdminPlayerJoined({
        sessionCode: code,
        username: rawName,
        totalPlayers: activeCount,
      });

      setAuthCookie(req, res, PLAYER_COOKIE, token);
      res.json({
        token,
        sessionCode: code,
        playerId,
        username: rawName,
        returnCode, // Shown ONCE to the new player
        isReturning: false,
      });
    } catch (err) {
      res.status(500).json({ error: 'حصل خطأ أثناء الانضمام للجلسة.' });
    }
  });

  app.post('/api/sessions/:code/leave', async (req, res) => {
    clearAuthCookie(req, res, PLAYER_COOKIE);
    res.json({ ok: true });
  });

  // ==================== PLAYER GAMEPLAY & CHAT ====================

  app.get('/api/sessions/:code/state', async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      const auth = await resolvePlayer(req, code);
      if (!auth) {
        res.status(401).json({ error: 'الجلسة انتهت أو تم إخراجك من الغرفة.' });
        return;
      }
      const state = await buildPlayerSessionState(code, auth.player.id);
      if (!state) {
        res.status(404).json({ error: 'الجلسة غير موجودة.' });
        return;
      }
      res.json(state);
    } catch (err) {
      res.status(500).json({ error: 'تعذر تحديث بيانات الجلسة.' });
    }
  });

  app.post('/api/sessions/:code/rounds/:roundId/answer', async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      const auth = await resolvePlayer(req, code);
      if (!auth) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const session = await tickSessionState(code);
      if (!session || session.status !== 'playing') {
        res.status(400).json({ error: 'الجلسة مش شغالة دلوقتي.' });
        return;
      }

      const round = await getRound(code, req.params.roundId);
      if (!round || round.status === 'draft') {
        res.status(404).json({ error: 'السؤال غير موجود.' });
        return;
      }
      if (session.activeRoundId !== round.id) {
        res.status(400).json({ error: 'الجولة دي انتهت بالفعل.' });
        return;
      }
      if (round.status === 'revealed' && round.revealReason !== 'timeout') {
        res.status(400).json({ error: 'الإجابات ظهرت بالفعل في الجولة دي.' });
        return;
      }

      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (text.length < 1 || text.length > 500) {
        res.status(400).json({ error: 'اكتب إجابة واضحة (من 1 إلى 500 حرف).' });
        return;
      }

      const existingAnswers = await listAnswers(code, round.id);
      if (existingAnswers.some((a) => a.playerId === auth.player.id)) {
        res.status(409).json({ error: 'أنت جاوبت بالفعل على السؤال ده ومفيش تعديل.' });
        return;
      }

      const now = Date.now();
      const isLate = round.status === 'revealed';
      // First answer starts the 6-minute countdown
      if (round.status === 'active' && !round.deadlineAt) {
        round.deadlineAt = now + ROUND_DURATION_MS;
        await saveRound(code, round);
      }

      const answer: AnswerRecord = {
        id: generateId('ans'),
        sessionCode: code,
        roundId: round.id,
        playerId: auth.player.id,
        username: auth.player.username,
        text,
        submittedAt: now,
        isLate,
      };
      await saveAnswer(code, answer);

      const updatedState = await buildPlayerSessionState(code, auth.player.id);
      res.json(updatedState);
    } catch (err) {
      res.status(500).json({ error: 'حصل خطأ أثناء حفظ إجابتك.' });
    }
  });

  app.post('/api/sessions/:code/rounds/:roundId/next', async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      const auth = await resolvePlayer(req, code);
      if (!auth) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const session = await tickSessionState(code);
      if (!session || session.status !== 'playing') {
        res.status(400).json({ error: 'الجلسة غير نشطة.' });
        return;
      }
      const round = await getRound(code, req.params.roundId);
      if (!round || round.id !== session.activeRoundId || round.status !== 'revealed') {
        res.status(400).json({ error: 'لا يمكن التخطي الآن.' });
        return;
      }
      if (!session.autoNextEnabled || !round.autoNextAt) {
        res.status(400).json({ error: 'الانتقال التلقائي غير نشط لهذه الجولة.' });
        return;
      }

      await triggerAutoNextRound(code, round.id);
      const updatedState = await buildPlayerSessionState(code, auth.player.id);
      res.json(updatedState);
    } catch (err) {
      res.status(500).json({ error: 'تعذر الانتقال للسؤال التالي.' });
    }
  });

  app.post('/api/sessions/:code/answers/:answerId/react', async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      const auth = await resolvePlayer(req, code);
      if (!auth) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const emoji = req.body?.emoji as ReactionEmoji;
      if (emoji !== '😂' && emoji !== '🔥' && emoji !== '😳') {
        res.status(400).json({ error: 'ريأكشن غير صالح.' });
        return;
      }

      const answers = await listAnswers(code);
      const targetAnswer = answers.find((a) => a.id === req.params.answerId);
      if (!targetAnswer) {
        res.status(404).json({ error: 'الإجابة غير موجودة.' });
        return;
      }
      const round = await getRound(code, targetAnswer.roundId);
      if (!round || round.status !== 'revealed') {
        res.status(400).json({ error: 'التفاعل متاح بعد ظهور الإجابات فقط.' });
        return;
      }

      const roundReactions = await listReactions(code, round.id);
      const existing = roundReactions.find(
        (r) => r.answerId === targetAnswer.id && r.playerId === auth.player.id,
      );

      if (existing) {
        if (existing.emoji === emoji) {
          await deleteReaction(code, existing.id);
        } else {
          existing.emoji = emoji;
          existing.createdAt = Date.now();
          await saveReaction(code, existing);
        }
      } else {
        await saveReaction(code, {
          id: generateId('rct'),
          sessionCode: code,
          roundId: round.id,
          answerId: targetAnswer.id,
          playerId: auth.player.id,
          emoji,
          createdAt: Date.now(),
        });
      }

      const updatedState = await buildPlayerSessionState(code, auth.player.id);
      res.json(updatedState);
    } catch (err) {
      res.status(500).json({ error: 'تعذر تسجيل التفاعل.' });
    }
  });

  app.post('/api/sessions/:code/chat', async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      const auth = await resolvePlayer(req, code);
      if (!auth) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      if (auth.player.isMuted) {
        res.status(403).json({ error: 'تم كتمك من الشات بواسطة الأدمن.' });
        return;
      }
      const session = await tickSessionState(code);
      if (!session) {
        res.status(404).json({ error: 'الجلسة غير موجودة.' });
        return;
      }

      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (text.length < 1 || text.length > 500) {
        res.status(400).json({ error: 'الرسالة لازم تكون بين 1 و500 حرف.' });
        return;
      }

      const msg: ChatMessageRecord = {
        id: generateId('msg'),
        sessionCode: code,
        playerId: auth.player.id,
        username: auth.player.username,
        text,
        createdAt: Date.now(),
      };
      await addChatMessage(code, msg);

      const updatedState = await buildPlayerSessionState(code, auth.player.id);
      res.json(updatedState);
    } catch (err) {
      res.status(500).json({ error: 'تعذر إرسال الرسالة.' });
    }
  });

  app.post('/api/sessions/:code/vote/start', async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      const auth = await resolvePlayer(req, code);
      if (!auth) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const session = await tickSessionState(code);
      if (!session || session.status === 'ended') {
        res.status(400).json({ error: 'الجلسة انتهت بالفعل.' });
        return;
      }
      if (session.activeVoteId) {
        res.status(409).json({ error: 'في تصويت شغال حالياً بالفعل.' });
        return;
      }

      const now = Date.now();
      if (auth.player.lastVoteRequestedAt && now < auth.player.lastVoteRequestedAt + VOTE_COOLDOWN_MS) {
        const secs = Math.ceil((auth.player.lastVoteRequestedAt + VOTE_COOLDOWN_MS - now) / 1000);
        res.status(429).json({ error: `استنى ${secs} ثانية قبل ما تطلب إنهاء تاني.` });
        return;
      }

      const vote: EndVoteRecord = {
        id: generateId('vot'),
        sessionCode: code,
        requesterId: auth.player.id,
        requesterName: auth.player.username,
        status: 'active',
        votes: { [auth.player.id]: 'yes' },
        createdAt: now,
        expiresAt: now + VOTE_DURATION_MS,
      };

      auth.player.lastVoteRequestedAt = now;
      await savePlayer(code, auth.player);
      await saveVote(code, vote);

      session.activeVoteId = vote.id;
      await saveSession(session);

      const updatedState = await buildPlayerSessionState(code, auth.player.id);
      res.json(updatedState);
    } catch (err) {
      res.status(500).json({ error: 'تعذر بدء التصويت.' });
    }
  });

  app.post('/api/sessions/:code/vote/:voteId/cast', async (req, res) => {
    try {
      const code = normalizeCode(req.params.code);
      const auth = await resolvePlayer(req, code);
      if (!auth) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const choice = req.body?.choice;
      if (choice !== 'yes' && choice !== 'no') {
        res.status(400).json({ error: 'اختيار غير صالح.' });
        return;
      }
      const session = await tickSessionState(code);
      if (!session || session.activeVoteId !== req.params.voteId) {
        res.status(400).json({ error: 'التصويت ده انتهى بالفعل.' });
        return;
      }
      const vote = await getVote(code, req.params.voteId);
      if (!vote || vote.status !== 'active') {
        res.status(400).json({ error: 'التصويت ده انتهى بالفعل.' });
        return;
      }
      if (vote.votes[auth.player.id]) {
        res.status(409).json({ error: 'أنت صوّتت بالفعل في الطلب ده.' });
        return;
      }

      vote.votes[auth.player.id] = choice;
      await saveVote(code, vote);

      const updatedState = await buildPlayerSessionState(code, auth.player.id);
      res.json(updatedState);
    } catch (err) {
      res.status(500).json({ error: 'تعذر تسجيل صوتك.' });
    }
  });

  // ==================== ADMIN AUTH & CONTROLS ====================

  app.get('/api/admin/me', async (req, res) => {
    const admin = await resolveAdmin(req);
    if (!admin) {
      res.json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, username: admin.username });
  });

  app.post('/api/admin/login', async (req, res) => {
    try {
      const lockKey = `adm:${getDeviceKey(req)}`;
      const gate = adminLoginLimiter.check(lockKey);
      if (!gate.allowed) {
        res.status(429).json({ error: formatArabicLockMinutes(gate.retryAfterSeconds) });
        return;
      }

      const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const adminCfg = await getAdminConfig();

      if (
        username.toLowerCase() !== adminCfg.username.toLowerCase() ||
        !verifySecret(password, adminCfg.passwordHash)
      ) {
        const fail = adminLoginLimiter.recordFailure(lockKey);
        res.status(fail.locked ? 429 : 401).json({
          error: fail.locked
            ? formatArabicLockMinutes(fail.retryAfterSeconds)
            : 'اسم المستخدم أو كلمة المرور غير صحيحة.',
        });
        return;
      }

      adminLoginLimiter.clear(lockKey);
      const token = signToken(
        {
          role: 'admin',
          username: adminCfg.username,
          jti: generateId('adm'),
          iat: Date.now(),
          exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
        },
        adminCfg.signingSecret,
      );

      setAuthCookie(req, res, ADMIN_COOKIE, token);
      res.json({ token, username: adminCfg.username });
    } catch (err) {
      res.status(500).json({ error: 'تعذر تسجيل دخول الأدمن.' });
    }
  });

  app.post('/api/admin/logout', (req, res) => {
    clearAuthCookie(req, res, ADMIN_COOKIE);
    res.json({ ok: true });
  });

  app.post('/api/admin/change-password', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'كلمة المرور الجديدة لازم تكون 6 حروف على الأقل.' });
        return;
      }
      const adminCfg = await getAdminConfig();
      if (!verifySecret(currentPassword, adminCfg.passwordHash)) {
        res.status(400).json({ error: 'كلمة المرور الحالية غلط.' });
        return;
      }

      adminCfg.passwordHash = hashSecret(newPassword);
      adminCfg.updatedAt = Date.now();
      await saveAdminConfig(adminCfg);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: 'تعذر تغيير كلمة المرور.' });
    }
  });

  app.get('/api/admin/sessions', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const sessions = await listSessions();
      const summaries = await Promise.all(
        sessions.map(async (s) => {
          const ticked = (await tickSessionState(s.code)) ?? s;
          const [players, rounds] = await Promise.all([listPlayers(s.code), listRounds(s.code)]);
          return {
            ...ticked,
            playerCount: players.filter((p) => !p.isDeleted).length,
            roundCount: rounds.filter((r) => r.status !== 'draft').length,
          };
        }),
      );
      res.json({ sessions: summaries });
    } catch (err) {
      res.status(500).json({ error: 'تعذر تحميل الجلسات.' });
    }
  });

  app.post('/api/admin/sessions', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }

      const rawAutoStart = req.body?.autoStartCount;
      let autoStartCount: number | null = null;
      if (rawAutoStart !== undefined && rawAutoStart !== null && rawAutoStart !== '') {
        const parsed = Number(rawAutoStart);
        if (!Number.isInteger(parsed) || parsed < 2 || parsed > 50) {
          res.status(400).json({ error: 'عدد اللاعبين للبدء التلقائي لازم يكون بين 2 و50.' });
          return;
        }
        autoStartCount = parsed;
      }

      const autoNextEnabled = req.body?.autoNextEnabled !== false;

      let code = generateSessionCode();
      for (let i = 0; i < 10; i += 1) {
        if (!(await getSession(code))) break;
        code = generateSessionCode();
      }

      const session: SessionRecord = {
        code,
        status: 'lobby',
        autoStartCount,
        autoStartAt: null,
        autoNextEnabled,
        createdAt: Date.now(),
        startedAt: null,
        endedAt: null,
        activeRoundId: null,
        activeVoteId: null,
      };
      await saveSession(session);
      res.json({ session });
    } catch (err) {
      res.status(500).json({ error: 'تعذر إنشاء الجلسة.' });
    }
  });

  app.get('/api/admin/sessions/:code', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const detail = await buildAdminSessionDetail(code);
      if (!detail) {
        res.status(404).json({ error: 'الجلسة غير موجودة.' });
        return;
      }
      res.json(detail);
    } catch (err) {
      res.status(500).json({ error: 'تعذر تحميل تفاصيل الجلسة.' });
    }
  });

  app.patch('/api/admin/sessions/:code/settings', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const session = await getSession(code);
      if (!session) {
        res.status(404).json({ error: 'الجلسة غير موجودة.' });
        return;
      }
      if (typeof req.body?.autoNextEnabled === 'boolean') {
        session.autoNextEnabled = req.body.autoNextEnabled;
      }
      if (req.body?.autoStartCount !== undefined) {
        if (req.body.autoStartCount === null || req.body.autoStartCount === '') {
          session.autoStartCount = null;
        } else {
          const parsed = Number(req.body.autoStartCount);
          if (Number.isInteger(parsed) && parsed >= 2 && parsed <= 50) {
            session.autoStartCount = parsed;
          }
        }
      }
      await saveSession(session);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر تحديث الإعدادات.' });
    }
  });

  app.post('/api/admin/sessions/:code/start', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const session = await getSession(code);
      if (!session) {
        res.status(404).json({ error: 'الجلسة غير موجودة.' });
        return;
      }
      if (session.status === 'ended') {
        res.status(400).json({ error: 'الجلسة انتهت بالفعل.' });
        return;
      }
      session.status = 'playing';
      session.startedAt = session.startedAt ?? Date.now();
      session.autoStartAt = null;
      await saveSession(session);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر بدء الجلسة.' });
    }
  });

  app.post('/api/admin/sessions/:code/end', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const session = await getSession(code);
      if (!session) {
        res.status(404).json({ error: 'الجلسة غير موجودة.' });
        return;
      }
      session.status = 'ended';
      session.endedAt = Date.now();
      session.activeVoteId = null;
      await saveSession(session);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر إنهاء الجلسة.' });
    }
  });

  app.post('/api/admin/sessions/:code/join-as-player', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const session = await tickSessionState(code);
      if (!session) {
        res.status(404).json({ error: 'الجلسة غير موجودة.' });
        return;
      }

      const rawName =
        typeof req.body?.username === 'string' && req.body.username.trim().length >= 2
          ? req.body.username.trim().slice(0, 24)
          : `${admin.username} (المضيف)`;
      const usernameLower = rawName.toLowerCase();

      const adminCfg = await getAdminConfig();
      const players = await listPlayers(code);
      let player = players.find((p) => !p.isDeleted && p.usernameLower === usernameLower) ?? null;
      const now = Date.now();

      if (!player) {
        if (session.status === 'ended') {
          res.status(400).json({ error: 'الجلسة انتهت بالفعل.' });
          return;
        }
        const playerId = generateId('plr');
        const returnCode = generateReturnCode();
        player = {
          id: playerId,
          sessionCode: code,
          username: rawName,
          usernameLower,
          returnCodeHash: hashSecret(returnCode),
          returnCodeEncrypted: encryptForAdmin(returnCode, adminCfg.signingSecret),
          tokenHash: '',
          isMuted: false,
          isDeleted: false,
          joinedAt: now,
          lastSeenAt: now,
          lastVoteRequestedAt: null,
        };
      }

      const token = signToken(
        {
          role: 'player',
          sessionCode: code,
          playerId: player.id,
          username: player.username,
          jti: generateId('jti'),
          iat: now,
          exp: now + 30 * 24 * 60 * 60 * 1000,
        },
        adminCfg.signingSecret,
      );
      player.tokenHash = sha256(token);
      player.lastSeenAt = now;
      await savePlayer(code, player);

      const activeCount = players.filter((p) => !p.isDeleted).length + (players.some((p) => p.id === player.id) ? 0 : 1);
      if (
        session.status === 'lobby' &&
        session.autoStartCount &&
        activeCount >= session.autoStartCount &&
        !session.autoStartAt
      ) {
        session.autoStartAt = now + AUTO_START_COUNTDOWN_MS;
        await saveSession(session);
      }

      setAuthCookie(req, res, PLAYER_COOKIE, token);
      res.json({
        token,
        sessionCode: code,
        playerId: player.id,
        username: player.username,
      });
    } catch (err) {
      res.status(500).json({ error: 'تعذر دخول الأدمن كلاعب في الجلسة.' });
    }
  });

  app.post('/api/admin/sessions/:code/rounds/generate', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const session = await getSession(code);
      if (!session || session.status === 'ended') {
        res.status(400).json({ error: 'الجلسة غير متاحة لتوليد سؤال.' });
        return;
      }

      const rounds = await listRounds(code);
      const previousQuestions = rounds.map((r) => r.question);
      const question = await generateMidnightQuestion(previousQuestions);
      const now = Date.now();

      const targetRoundId = typeof req.body?.roundId === 'string' ? req.body.roundId : null;
      if (targetRoundId) {
        const draft = await getRound(code, targetRoundId);
        if (draft && draft.status === 'draft') {
          draft.question = question;
          draft.source = 'gemini';
          await saveRound(code, draft);
          res.json(await buildAdminSessionDetail(code));
          return;
        }
      }

      const nextNum = rounds.reduce((m, r) => Math.max(m, r.roundNumber), 0) + 1;
      const draft: RoundRecord = {
        id: generateId('rnd'),
        sessionCode: code,
        roundNumber: nextNum,
        question,
        source: 'gemini',
        status: 'draft',
        createdAt: now,
        publishedAt: null,
        deadlineAt: null,
        revealedAt: null,
        revealReason: null,
        autoNextAt: null,
      };
      await saveRound(code, draft);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر توليد سؤال من Gemini.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/admin/sessions/:code/rounds', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const session = await getSession(code);
      if (!session || session.status === 'ended') {
        res.status(400).json({ error: 'الجلسة غير متاحة.' });
        return;
      }

      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (question.length < 3 || question.length > 400) {
        res.status(400).json({ error: 'نص السؤال لازم يكون بين 3 و400 حرف.' });
        return;
      }

      const rounds = await listRounds(code);
      if (rounds.some((r) => r.question.trim() === question)) {
        res.status(409).json({ error: 'السؤال ده اتسأل قبل كده في نفس الجلسة.' });
        return;
      }

      const publishNow = Boolean(req.body?.publishNow);
      const now = Date.now();
      const nextNum = rounds.reduce((m, r) => Math.max(m, r.roundNumber), 0) + 1;

      const round: RoundRecord = {
        id: generateId('rnd'),
        sessionCode: code,
        roundNumber: nextNum,
        question,
        source: 'custom',
        status: publishNow ? 'active' : 'draft',
        createdAt: now,
        publishedAt: publishNow ? now : null,
        deadlineAt: null,
        revealedAt: null,
        revealReason: null,
        autoNextAt: null,
      };
      await saveRound(code, round);

      if (publishNow) {
        if (session.status === 'lobby') {
          session.status = 'playing';
          session.startedAt = session.startedAt ?? now;
          session.autoStartAt = null;
        }
        session.activeRoundId = round.id;
        await saveSession(session);
      }

      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر إضافة السؤال.' });
    }
  });

  app.patch('/api/admin/sessions/:code/rounds/:roundId', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const session = await getSession(code);
      const round = await getRound(code, req.params.roundId);
      if (!session || !round) {
        res.status(404).json({ error: 'الجولة غير موجودة.' });
        return;
      }

      if (typeof req.body?.question === 'string') {
        const q = req.body.question.trim();
        if (q.length < 3 || q.length > 400) {
          res.status(400).json({ error: 'نص السؤال لازم يكون بين 3 و400 حرف.' });
          return;
        }
        const rounds = await listRounds(code);
        if (rounds.some((r) => r.id !== round.id && r.question.trim() === q)) {
          res.status(409).json({ error: 'السؤال ده مكرر في نفس الجلسة.' });
          return;
        }
        round.question = q;
      }

      const now = Date.now();
      if (req.body?.publish === true && round.status === 'draft') {
        round.status = 'active';
        round.publishedAt = now;
        if (session.status === 'lobby') {
          session.status = 'playing';
          session.startedAt = session.startedAt ?? now;
          session.autoStartAt = null;
        }
        session.activeRoundId = round.id;
        await saveSession(session);
      }

      if (req.body?.revealNow === true && round.status === 'active') {
        round.status = 'revealed';
        round.revealedAt = now;
        round.revealReason = 'admin';
        round.autoNextAt = null;
      }

      await saveRound(code, round);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر تعديل الجولة.' });
    }
  });

  app.delete('/api/admin/sessions/:code/answers/:answerId', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      await deleteAnswer(code, req.params.answerId);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر حذف الإجابة.' });
    }
  });

  app.delete('/api/admin/sessions/:code/chat/:messageId', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      await deleteChatMessage(code, req.params.messageId);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر حذف الرسالة.' });
    }
  });

  app.post('/api/admin/sessions/:code/players/:playerId/mute', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const player = await getPlayer(code, req.params.playerId);
      if (!player) {
        res.status(404).json({ error: 'اللاعب غير موجود.' });
        return;
      }
      player.isMuted = Boolean(req.body?.muted);
      await savePlayer(code, player);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر تحديث حالة الكتم.' });
    }
  });

  app.post('/api/admin/sessions/:code/players/:playerId/reset-code', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const player = await getPlayer(code, req.params.playerId);
      if (!player) {
        res.status(404).json({ error: 'اللاعب غير موجود.' });
        return;
      }
      const adminCfg = await getAdminConfig();
      const newCode = generateReturnCode();
      player.returnCodeHash = hashSecret(newCode);
      player.returnCodeEncrypted = encryptForAdmin(newCode, adminCfg.signingSecret);
      await savePlayer(code, player);
      res.json({ returnCode: newCode, detail: await buildAdminSessionDetail(code) });
    } catch (err) {
      res.status(500).json({ error: 'تعذر إعادة تعيين كود الرجوع.' });
    }
  });

  app.delete('/api/admin/sessions/:code/players/:playerId', async (req, res) => {
    try {
      const admin = await resolveAdmin(req);
      if (!admin) {
        res.status(401).json({ error: 'غير مصرح لك.' });
        return;
      }
      const code = normalizeCode(req.params.code);
      const player = await getPlayer(code, req.params.playerId);
      if (!player) {
        res.status(404).json({ error: 'اللاعب غير موجود.' });
        return;
      }
      player.isDeleted = true;
      player.tokenHash = '';
      await savePlayer(code, player);
      res.json(await buildAdminSessionDetail(code));
    } catch (err) {
      res.status(500).json({ error: 'تعذر حذف اللاعب.' });
    }
  });

  // ==================== VITE / STATIC SPA ====================

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Midnight] نص الليل server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
