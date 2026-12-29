import { authenticateSocket } from '../middleware/auth.js';

export function setupSockets(io) {
  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    const user = socket.user;
    if (!user) return;

    socket.join('sanctuary');
    socket.join(`role:${user.role}`);
    socket.join(`user:${user._id.toString()}`);

    console.log(`[Socket] Connected: ${user.email} (${user.role}) [${socket.id}]`);

    socket.emit('connected', {
      userId: user._id,
      role: user.role,
      serverTime: new Date().toISOString(),
    });

    socket.on('disconnect', (reason) => {
      console.log(`[Socket] Disconnected: ${user.email} (${reason})`);
    });
  });
}

export function emitEvent(reqOrIo, eventName, payload) {
  const io = reqOrIo?.app ? reqOrIo.app.get('io') : reqOrIo;
  if (io) {
    io.to('sanctuary').emit(eventName, payload);
  }
}
