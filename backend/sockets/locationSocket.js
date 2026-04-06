// sockets/locationSocket.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const initLocationSocket = (io) => {
  const locationNS = io.of('/location');

  locationNS.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  locationNS.on('connection', (socket) => {
    console.log(`📍 Location socket connected: ${socket.user.name}`);

    // User joins their own room
    socket.join(`user:${socket.user._id}`);

    // Guardian subscribes to watch a user
    socket.on('watch:start', ({ targetUserId }) => {
      socket.join(`watching:${targetUserId}`);
      console.log(`👁️  ${socket.user.name} watching user ${targetUserId}`);
    });

    socket.on('watch:stop', ({ targetUserId }) => {
      socket.leave(`watching:${targetUserId}`);
    });

    // User broadcasts location
    socket.on('location:broadcast', (data) => {
      locationNS.to(`watching:${socket.user._id}`).emit('location:update', {
        ...data,
        userId: socket.user._id,
        userName: socket.user.name,
        timestamp: Date.now(),
      });
    });

    socket.on('disconnect', () => {
      console.log(`📍 Location socket disconnected: ${socket.user.name}`);
    });
  });
};

module.exports = { initLocationSocket };
