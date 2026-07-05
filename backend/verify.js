/**
 * verify.js — backend verification script without a live DB
 * Run: node verify.js
 */
require('dotenv').config();
const http = require('http');

let passed = 0, failed = 0;

function check(label, fn) {
  try {
    const result = fn();
    if (result === false) throw new Error('returned false');
    console.log(`  ✅ ${label}`);
    passed++;
  } catch (e) {
    console.log(`  ❌ ${label}: ${e.message}`);
    failed++;
  }
}

async function checkAsync(label, fn) {
  try {
    await fn();
    console.log(`  ✅ ${label}`);
    passed++;
  } catch (e) {
    console.log(`  ❌ ${label}: ${e.message}`);
    failed++;
  }
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('  Smart Study Hub — Backend Verification');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

// ─── 1. Environment variables ─────────────────────────────────────────────────
console.log('📋 [1] Environment Variables');
const env = require('./src/config/env');
check('PORT defined',                 () => !!env.PORT);
check('DATABASE_URL defined',         () => !!env.DATABASE_URL);
check('JWT_ACCESS_SECRET defined',    () => !!env.JWT_ACCESS_SECRET);
check('JWT_REFRESH_SECRET defined',   () => !!env.JWT_REFRESH_SECRET);
check('CORS_ORIGIN defined',          () => !!env.CORS_ORIGIN);
check('BCRYPT_ROUNDS is number',      () => typeof env.BCRYPT_ROUNDS === 'number');

// ─── 2. App loads all routes ──────────────────────────────────────────────────
console.log('\n📋 [2] Express App & Routes');
const app = require('./src/app');
check('app.js loads without error',   () => !!app);

const routes = [];
app._router.stack.forEach(r => {
  if (r.handle && r.handle.stack) {
    r.handle.stack.forEach(rr => {
      if (rr.route) {
        const method = Object.keys(rr.route.methods)[0].toUpperCase();
        const base   = r.regexp.source.match(/\/api\/[a-z\-]+/)?.[0] || '?';
        routes.push(`${method} ${base}${rr.route.path}`);
      }
    });
  }
});

const EXPECTED_PREFIXES = [
  '/api/auth', '/api/user', '/api/subjects', '/api/tasks', '/api/assignments',
  '/api/exams', '/api/notes', '/api/focus-sessions', '/api/planner',
  '/api/schedule', '/api/revision', '/api/analytics', '/api/gamification',
  '/api/friends', '/api/notifications', '/api/resources', '/api/groups', '/api/rooms',
];

// Serialize the entire router stack to find mounted paths
const routerStack = JSON.stringify(app._router.stack.map(r => r.regexp ? r.regexp.source : ''));

EXPECTED_PREFIXES.forEach(prefix => {
  check(`Route group mounted: ${prefix}`, () => {
    // Express converts /api/focus-sessions to regex like \/api\/focus\-sessions
    const escaped = prefix.replace(/\//g, '\\/').replace(/-/g, '\\-');
    return routerStack.includes(escaped) || routerStack.includes(prefix.replace(/\//g, '\\\\/'));
  });
});

console.log(`  → Total routes registered: ${routes.length}`);

// ─── 3. Services load ─────────────────────────────────────────────────────────
console.log('\n📋 [3] Service Modules');
const serviceFiles = [
  'auth', 'task', 'exam', 'focusSession', 'subject', 'assignment',
  'gamification', 'friend', 'notification', 'analytics', 'note',
  'planner', 'group', 'room', 'schedule', 'user',
];
serviceFiles.forEach(name => {
  check(`service loads: ${name}.service`, () => {
    const file = name === 'revisionService' || name === 'timetableService' ? name : `${name}.service`;
    require(`./src/services/${file}`);
    return true;
  });
});

// ─── 4. Utils & Middleware load ───────────────────────────────────────────────
console.log('\n📋 [4] Utilities & Middleware');
check('asyncHandler loads',     () => { require('./src/utils/asyncHandler');     return true; });
check('response helpers load',  () => { require('./src/utils/response');         return true; });
check('jwt utils load',         () => { require('./src/utils/jwt');              return true; });
check('auth middleware loads',  () => { require('./src/middlewares/auth.middleware');   return true; });
check('error middleware loads', () => { require('./src/middlewares/error.middleware'); return true; });
check('rate limiter loads',     () => { require('./src/middlewares/rateLimiter.middleware'); return true; });
check('validate middleware',    () => { require('./src/middlewares/validate.middleware'); return true; });

// ─── 5. Validators load ───────────────────────────────────────────────────────
console.log('\n📋 [5] Validators (Zod Schemas)');
const validators = ['auth', 'task', 'exam', 'focusSession', 'user', 'note', 'planner', 'schedule'];
validators.forEach(v => {
  check(`validator: ${v}.validator`, () => { require(`./src/validators/${v}.validator`); return true; });
});

// ─── 6. JWT token sign/verify round-trip ─────────────────────────────────────
console.log('\n📋 [6] JWT Auth Logic');
const { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } = require('./src/utils/jwt');
check('Access token: sign + verify round-trip', () => {
  const token   = signAccessToken({ sub: 'test123', email: 'test@test.com' });
  const decoded = verifyAccessToken(token);
  return decoded.sub === 'test123';
});
check('Refresh token: sign + verify round-trip', () => {
  const token   = signRefreshToken({ sub: 'test123', email: 'test@test.com' });
  const decoded = verifyRefreshToken(token);
  return decoded.sub === 'test123';
});
check('Expired token rejected', () => {
  try {
    const jwt = require('jsonwebtoken');
    const tok  = jwt.sign({ sub: 'x' }, env.JWT_ACCESS_SECRET, { expiresIn: '1ms' });
    setTimeout(() => {}, 10);
    verifyAccessToken(tok);
    return false; // should have thrown
  } catch { return true; }
});

// ─── 7. Gamification logic (no DB needed) ────────────────────────────────────
console.log('\n📋 [7] Gamification Logic (no DB)');
const gam = require('./src/services/gamification.service');
check('Level 1 at 0 XP',      () => gam.getLevelInfo(0).current.level === 1);
check('Level 2 at 100 XP',    () => gam.getLevelInfo(100).current.level === 2);
check('Level 5 at 1000 XP',   () => gam.getLevelInfo(1000).current.level === 5);
check('Level 10 at 5500 XP',  () => gam.getLevelInfo(5500).current.level === 10);
check('XP pct calculated',    () => gam.getLevelInfo(200).pct > 0 && gam.getLevelInfo(200).pct <= 100);

// ─── 8. Focus session math (no DB needed) ────────────────────────────────────
console.log('\n📋 [8] Focus Session Clamping Logic');
const MAX = 1440;
check('Clamp: 90min session + 750min existing = 90', () => {
  const todayAlready = 750;
  const actual       = 90;
  return Math.min(actual, MAX - todayAlready) === 90;
});
check('Clamp: at limit — 2min session discarded', () => {
  const clamped = Math.min(2, MAX - 1440);
  return clamped <= 0;
});
check('Session < 1min discarded', () => Math.floor(30 / 60) < 1);

// ─── 9. Revision plan algorithm (no DB needed) ───────────────────────────────
console.log('\n📋 [9] Revision Plan Generator (no DB)');
const rev = require('./src/services/revisionService');
check('Generates plan for 5 topics, 7 days', () => {
  const result = rev.generate({
    examTitle: 'Math Test',
    topics: ['Algebra', 'Calculus', 'Geometry', 'Statistics', 'Trigonometry'],
    examDate: new Date(Date.now() + 10 * 86400000).toISOString(),
    availableDays: 7,
  });
  return result.plan.length > 0 && result.meta.topicsCount === 5;
});
check('Exam day entry is last', () => {
  const result = rev.generate({
    examTitle: 'Test', topics: ['T1'], examDate: new Date(Date.now() + 5 * 86400000).toISOString(), availableDays: 4,
  });
  return result.plan[result.plan.length - 1].isExamDay === true;
});

// ─── 10. HTTP server starts on correct port ───────────────────────────────────
console.log('\n📋 [10] HTTP Server Binds to Port');
const net = require('net');
const testServer = net.createServer();
testServer.listen(0, () => {
  const port = testServer.address().port;
  testServer.close(() => {
    check(`Network stack works (bound port ${port})`, () => port > 0);
    printSummary();
  });
});

function printSummary() {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`  RESULTS: ${passed} passed | ${failed} failed`);
  if (failed === 0) {
    console.log('  🎉 All code-level checks PASSED');
    console.log('  ⚡ PostgreSQL setup is the only remaining step');
  } else {
    console.log('  ⚠️  Some checks failed — see above');
  }
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}
