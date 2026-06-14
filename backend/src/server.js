// src/server.js
require('dotenv').config();
require('express-async-errors');

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const logger = require('./utils/logger');
const { errorHandler, notFound } = require('./middlewares/error.middleware');
const { setupChatSocket } = require('./sockets/chat.socket');

// ─── Route Imports ─────────────────────────────────────────────────────
const authRoutes = require('./routes/auth.routes');
const groupRoutes = require('./routes/group.routes');
const expenseRoutes = require('./routes/expense.routes');
const settlementRoutes = require('./routes/settlement.routes');
const importRoutes = require('./routes/import.routes');
const chatRoutes = require('./routes/chat.routes');
const notificationRoutes = require('./routes/notification.routes');
const auditRoutes = require('./routes/audit.routes');
const reportRoutes = require('./routes/report.routes');
const statementRoutes = require('./routes/statement.routes');

// ─── App Setup ─────────────────────────────────────────────────────────
const app = express();
const server = http.createServer(app);

// ─── Socket.io ─────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});
setupChatSocket(io);
app.set('io', io); // make io accessible in controllers

// ─── Ensure uploads dir exists ──────────────────────────────────────────
const uploadsDir = path.join(__dirname, '../uploads');
['avatars', 'receipts', 'attachments', 'statements'].forEach((folder) => {
  const dir = path.join(uploadsDir, folder);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ─── Ensure logs dir exists ─────────────────────────────────────────────
const logsDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

// ─── Security & Parsing Middleware ─────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// ─── Logging ──────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined', {
    stream: { write: (message) => logger.info(message.trim()) },
  }));
}

// ─── Rate Limiting ─────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Auth routes get stricter rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 20,
  message: { success: false, message: 'Too many auth attempts. Please try again later.' },
});
app.use('/api/auth/', authLimiter);

// ─── Static Files (local uploads) ─────────────────────────────────────
app.use('/uploads', express.static(uploadsDir));

// ─── Health Check ─────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'SplitWise API',
    version: '1.0.0',
    env: process.env.NODE_ENV,
  });
});

// ─── API Routes ───────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/groups/:groupId/expenses', expenseRoutes);
app.use('/api/groups/:groupId/settlements', settlementRoutes);
app.use('/api/groups/:groupId/imports', importRoutes);
app.use('/api/groups/:groupId/chat', chatRoutes);
app.use('/api/groups/:groupId/audit', auditRoutes);
app.use('/api/groups/:groupId/reports', reportRoutes);
app.use('/api/groups/:groupId/statements', statementRoutes);
app.use('/api/notifications', notificationRoutes);

// Currency routes (public)
app.get('/api/currencies', async (req, res) => {
  const prisma = require('./config/database');
  const currencies = await prisma.currency.findMany({ where: { isActive: true } });
  res.json({ success: true, data: currencies });
});

// ─── 404 & Error Handlers ─────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  logger.info(`🚀 SplitWise API running on port ${PORT}`);
  logger.info(`📝 Environment: ${process.env.NODE_ENV}`);
  logger.info(`🔗 Health: http://localhost:${PORT}/health`);
  logger.info(`📁 Uploads: http://localhost:${PORT}/uploads`);
  logger.info(`🔌 WebSocket ready on port ${PORT}`);
});

// ─── Graceful Shutdown ─────────────────────────────────────────────────
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received. Graceful shutdown...');
  const prisma = require('./config/database');
  await prisma.$disconnect();
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('unhandledRejection', (err) => {
  logger.error('Unhandled rejection:', err.message);
});

module.exports = { app, server, io };
