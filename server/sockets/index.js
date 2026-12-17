const jwt = require('jsonwebtoken');
const User = require('../models/User');

let ioInstance;

exports.init = (io) => {
  ioInstance = io;

  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!authToken) {
        return next(new Error('Authentication required'));
      }
      if (!process.env.JWT_SECRET) {
        return next(new Error('Server authentication is not configured'));
      }

      const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id name role');
      if (!user) {
        return next(new Error('Invalid session'));
      }

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('nexus-room');
    if (socket.user?._id) {
      socket.join(`user:${socket.user._id}`);
    }
    socket.on('disconnect', () => {});
  });
};

exports.emit = (event, payload) => {
  if (ioInstance) {
    ioInstance.to('nexus-room').emit(event, payload);
  }
};

exports.emitToUser = (userId, event, payload) => {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId}`).emit(event, payload);
  }
};
