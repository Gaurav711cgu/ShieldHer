// sockets/sosSocket.js
const jwt = require('jsonwebtoken');

const initSOSSocket = (io) => {
  // Main namespace handles SOS events
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (token) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.userId = decoded.id;
      }
      next();
    } catch {
      next(); // Allow unauthenticated for tracking page
    }
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }

    // Guardian/tracking page joins SOS room by ID
    socket.on('sos:join', ({ sosId, phone }) => {
      socket.join(`sos:${sosId}`);
      if (phone) socket.join(`guardian:${phone}`);
      console.log(`🔴 Client joined SOS room: ${sosId}`);
    });

    socket.on('sos:leave', ({ sosId }) => {
      socket.leave(`sos:${sosId}`);
    });

    // Guardian sends safe confirmation
    socket.on('guardian:safe_confirm', ({ sosId, guardianName }) => {
      io.to(`sos:${sosId}`).emit('guardian:confirmed_safe', {
        guardianName,
        timestamp: Date.now(),
      });
    });

    socket.on('disconnect', () => {});
  });
};

module.exports = { initSOSSocket };
