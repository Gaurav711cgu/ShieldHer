require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/database');
const connectRedis = require('./config/redis');
const initFirebase = require('./config/firebase');
const { initLocationSocket } = require('./sockets/locationSocket');
const { initSOSSocket } = require('./sockets/sosSocket');

// Route imports
const authRoutes = require('./routes/auth');
const sosRoutes = require('./routes/sos');
const locationRoutes = require('./routes/location');
const incidentRoutes = require('./routes/incidents');
const guardianRoutes = require('./routes/guardians');
const routeRoutes = require('./routes/safeRoute');
const chatbotRoutes = require('./routes/chatbot');
const userRoutes = require('./routes/users');

const app = express();
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: [process.env.CLIENT_URL, process.env.MOBILE_URL, '*'],
    methods: ['GET', 'POST'],
  },
});

// Connect to services
connectDB();
connectRedis();
initFirebase();

// Global rate limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' },
});

// Middleware
app.use(helmet());
app.use(cors({ origin: '*', credentials: true }));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/api/', limiter);

// Make io accessible in routes
app.set('io', io);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/sos', sosRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/guardians', guardianRoutes);
app.use('/api/route', routeRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/users', userRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'ShieldHer API' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// Init sockets
initLocationSocket(io);
initSOSSocket(io);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`\n🛡️  ShieldHer API running on port ${PORT}`);
  console.log(`📡  WebSocket server ready`);
  console.log(`🌍  Environment: ${process.env.NODE_ENV}\n`);
});

module.exports = { app, server, io };
