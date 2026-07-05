/**
 * src/socket/roomHandlers.js
 * Handles all study room Socket.io events.
 */
const prisma = require('../lib/prisma');

const roomHandlers = (io, socket) => {
  const userId = socket.data.userId;

  /**
   * join-room: User joins a socket room channel.
   * Validates DB membership before allowing.
   */
  socket.on('join-room', async ({ roomId }) => {
    try {
      if (!roomId) return socket.emit('error', { message: 'roomId is required' });

      const isMember = await prisma.studyRoomMember.findUnique({
        where: { roomId_userId: { roomId, userId } },
      });
      if (!isMember) return socket.emit('error', { message: 'Not a member of this room' });

      socket.join(`room:${roomId}`);

      // Broadcast to others in the room
      socket.to(`room:${roomId}`).emit('member-joined', {
        userId,
        roomId,
        timestamp: new Date().toISOString(),
      });

      // Send current room state to the joining user
      const room = await prisma.studyRoom.findUnique({
        where:   { id: roomId },
        include: { members: { select: { userId: true } } },
      });
      socket.emit('room-updated', { roomId, memberCount: room?.members.length || 0 });
    } catch (err) {
      socket.emit('error', { message: 'Failed to join room' });
    }
  });

  /**
   * leave-room: User leaves a socket room channel.
   */
  socket.on('leave-room', ({ roomId }) => {
    socket.leave(`room:${roomId}`);
    socket.to(`room:${roomId}`).emit('member-left', {
      userId,
      roomId,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * start-focus: User starts a focus session in a room.
   */
  socket.on('start-focus', ({ roomId, subject, mode }) => {
    io.to(`room:${roomId}`).emit('focus-started', {
      userId,
      roomId,
      subject,
      mode: mode || 'Pomodoro',
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * stop-focus: User ends a focus session.
   */
  socket.on('stop-focus', ({ roomId, mins }) => {
    io.to(`room:${roomId}`).emit('focus-ended', {
      userId,
      roomId,
      mins,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * chat-message: Send a message to the room.
   */
  socket.on('chat-message', async ({ roomId, text }) => {
    if (!text || !text.trim()) return socket.emit('error', { message: 'Message cannot be empty' });

    // Validate membership
    const isMember = await prisma.studyRoomMember.findUnique({
      where: { roomId_userId: { roomId, userId } },
    });
    if (!isMember) return socket.emit('error', { message: 'Not a member of this room' });

    io.to(`room:${roomId}`).emit('new-message', {
      roomId,
      userId,
      text:      text.trim(),
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * Auto-leave all rooms on disconnect.
   */
  socket.on('disconnect', () => {
    // Notify all rooms the socket was in
    const rooms = [...socket.rooms].filter((r) => r.startsWith('room:'));
    rooms.forEach((r) => {
      const roomId = r.replace('room:', '');
      socket.to(r).emit('member-left', {
        userId,
        roomId,
        timestamp: new Date().toISOString(),
        reason:    'disconnect',
      });
    });
  });
};

module.exports = { roomHandlers };
