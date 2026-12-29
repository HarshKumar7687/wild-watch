import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB } from './config/db.js';
import { setupSockets } from './sockets/socketHandler.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import cameraRoutes from './routes/cameraRoutes.js';
import feedingRoutes from './routes/feedingRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import User from './models/User.js';
import Camera from './models/Camera.js';
import FeedingLog from './models/FeedingLog.js';
import AidAlert from './models/AidAlert.js';

const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const allowedOrigins = CLIENT_ORIGIN.split(',').map((s) => s.trim());

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io);
setupSockets(io);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'wildwatch-api',
    timestamp: new Date().toISOString(),
    sanctuaryCenter: {
      lat: Number(process.env.SANCTUARY_CENTER_LAT) || 22.9,
      lng: Number(process.env.SANCTUARY_CENTER_LNG) || 86.2,
    },
  });
});

// REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/cameras', cameraRoutes);
app.use('/api/feeding', feedingRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/alerts', alertRoutes);

app.use(notFound);
app.use(errorHandler);

async function start() {
  await connectDB();
  await Promise.all([
    User.syncIndexes(),
    Camera.syncIndexes(),
    FeedingLog.syncIndexes(),
    AidAlert.syncIndexes(),
  ]);
  server.listen(PORT, () => {
    console.log(`[WildWatch API] Listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[WildWatch API] Fatal startup error:', err.message);
  process.exit(1);
});
