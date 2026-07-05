/**
 * src/app.js
 * Express app configuration — middleware, routes, error handlers.
 */
require('dotenv').config();

const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const morgan       = require('morgan');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const { globalErrorHandler, notFoundHandler } = require('./middlewares/error.middleware');
const { generalRateLimiter }                  = require('./middlewares/rateLimiter.middleware');
const { stripForbiddenFields }                = require('./middlewares/validate.middleware');

// ─── Route imports ───────────────────────────────────────────────────────────
const authRoutes         = require('./routes/auth.routes');
const userRoutes         = require('./routes/user.routes');
const subjectRoutes      = require('./routes/subject.routes');
const taskRoutes         = require('./routes/task.routes');
const assignmentRoutes   = require('./routes/assignment.routes');
const examRoutes         = require('./routes/exam.routes');
const noteRoutes         = require('./routes/note.routes');
const focusSessionRoutes = require('./routes/focusSession.routes');
const plannerRoutes      = require('./routes/planner.routes');
const scheduleRoutes     = require('./routes/schedule.routes');
const roomRoutes         = require('./routes/room.routes');
const groupRoutes        = require('./routes/group.routes');
const sharedGoalRoutes   = require('./routes/sharedGoal.routes');
const alertRoutes        = require('./routes/alert.routes');
const analyticsRoutes    = require('./routes/analytics.routes');
const resourcesRoutes    = require('./routes/resources.routes');
const aiRoutes           = require('./routes/ai.routes');
const timetableRoutes    = require('./routes/timetable.routes');
const revisionRoutes     = require('./routes/revision.routes');
const quizRoutes         = require('./routes/quiz.routes');
const gamificationRoutes = require('./routes/gamification.routes');
const friendRoutes       = require('./routes/friend.routes');
const notificationRoutes = require('./routes/notification.routes');


const app = express();

// ─── Global Middleware ────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin:      env.CORS_ORIGIN,
  credentials: true,
  methods:     ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(generalRateLimiter);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ success: true, message: 'Smart Study Hub API is running', timestamp: new Date().toISOString() });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/user',          userRoutes);
app.use('/api/subjects',      subjectRoutes);
app.use('/api/tasks',         taskRoutes);
app.use('/api/assignments',   assignmentRoutes);
app.use('/api/exams',         examRoutes);
app.use('/api/notes',         noteRoutes);
app.use('/api/focus-sessions',focusSessionRoutes);
app.use('/api/planner',       plannerRoutes);
app.use('/api/schedule',      scheduleRoutes);
app.use('/api/rooms',         roomRoutes);
app.use('/api/groups',        groupRoutes);
app.use('/api/shared-goals',  sharedGoalRoutes);
app.use('/api/alerts',        alertRoutes);
app.use('/api/analytics',     analyticsRoutes);
app.use('/api/resources',     resourcesRoutes);
app.use('/api/ai',            aiRoutes);
app.use('/api/timetable',     timetableRoutes);
app.use('/api/revision',      revisionRoutes);
app.use('/api/quiz',          quizRoutes);
app.use('/api/gamification',  gamificationRoutes);
app.use('/api/friends',       friendRoutes);
app.use('/api/notifications', notificationRoutes);


// ─── 404 + Error handlers ────────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(globalErrorHandler);

module.exports = app;
