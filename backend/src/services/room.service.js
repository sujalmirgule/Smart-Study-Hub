/**
 * src/services/room.service.js
 */
const prisma                  = require('../lib/prisma');
const { generateRoomCode }    = require('../utils/crypto');
const { getPaginationParams } = require('./task.service');

const MAX_ROOMS_PER_USER = 10;

const listRooms = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const rooms = await prisma.studyRoom.findMany({
    skip,
    take:    limit,
    orderBy: { createdAt: 'desc' },
    where: {
      OR: [
        { hostId: userId },
        { members: { some: { userId } } }
      ]
    },
    include: {
      host:    { select: { id: true, name: true } },
      members: { select: { userId: true, user: { select: { name: true } } } },
    },
  });
  const total = await prisma.studyRoom.count();
  return { rooms: rooms.map(decorateRoom.bind(null, userId)), page, limit, total };
};

const createRoom = async (userId, data) => {
  // Check user isn't in too many rooms
  const myRooms = await prisma.studyRoomMember.count({ where: { userId } });
  if (myRooms >= MAX_ROOMS_PER_USER) {
    const err = new Error(`You can join at most ${MAX_ROOMS_PER_USER} rooms at once`);
    err.statusCode = 400; throw err;
  }

  // Generate a unique room code
  let code, exists;
  do {
    code   = generateRoomCode(data.subject);
    exists = await prisma.studyRoom.findUnique({ where: { code } });
  } while (exists);

  const room = await prisma.studyRoom.create({
    data: {
      ...data,
      hostId:  userId,
      code,
      status:  'open',
      members: { create: { userId } },
    },
    include: {
      host:    { select: { id: true, name: true } },
      members: { select: { userId: true, user: { select: { name: true } } } },
    },
  });
  return decorateRoom(userId, room);
};

const getRoom = async (userId, id) => {
  const room = await prisma.studyRoom.findUnique({
    where:   { id },
    include: {
      host:    { select: { id: true, name: true } },
      members: { select: { userId: true, user: { select: { name: true } } } },
    },
  });
  if (!room) { const err = new Error('Room not found'); err.statusCode = 404; throw err; }
  return decorateRoom(userId, room);
};

const joinRoom = async (userId, code) => {
  const room = await prisma.studyRoom.findUnique({ where: { code }, include: { members: true } });
  if (!room) { const err = new Error('Room not found'); err.statusCode = 404; throw err; }
  if (room.status === 'closed') { const err = new Error('Room is closed'); err.statusCode = 400; throw err; }

  const alreadyMember = room.members.some((m) => m.userId === userId);
  if (alreadyMember) { const err = new Error('Already a member'); err.statusCode = 409; throw err; }

  if (room.members.length >= room.max) {
    const err = new Error('Room is full'); err.statusCode = 400; throw err;
  }

  const myRooms = await prisma.studyRoomMember.count({ where: { userId } });
  if (myRooms >= MAX_ROOMS_PER_USER) {
    const err = new Error(`You can join at most ${MAX_ROOMS_PER_USER} rooms at once`);
    err.statusCode = 400; throw err;
  }

  await prisma.studyRoomMember.create({ data: { roomId: room.id, userId } });
  return getRoom(userId, room.id);
};

const leaveRoom = async (userId, roomId) => {
  const member = await prisma.studyRoomMember.findUnique({ where: { roomId_userId: { roomId, userId } } });
  if (!member) { const err = new Error('Not a member'); err.statusCode = 400; throw err; }
  await prisma.studyRoomMember.delete({ where: { roomId_userId: { roomId, userId } } });
};

const deleteRoom = async (userId, roomId, io) => {
  const room = await prisma.studyRoom.findUnique({ where: { id: roomId } });
  if (!room) { const err = new Error('Room not found'); err.statusCode = 404; throw err; }
  if (room.hostId !== userId) { const err = new Error('Only the host can delete a room'); err.statusCode = 403; throw err; }

  await prisma.studyRoom.delete({ where: { id: roomId } });

  // Notify all socket clients in the room
  if (io) io.to(`room:${roomId}`).emit('room-closed', { roomId });
};

const getRoomMembers = async (roomId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const [members, total] = await prisma.$transaction([
    prisma.studyRoomMember.findMany({
      where:   { roomId },
      skip,
      take:    limit,
      include: { user: { select: { id: true, name: true } } },
    }),
    prisma.studyRoomMember.count({ where: { roomId } }),
  ]);
  return { members, page, limit, total };
};

const decorateRoom = (userId, room) => ({
  ...room,
  memberCount: room.members?.length || 0,
  joined:      room.members?.some((m) => m.userId === userId) || false,
  isHost:      room.hostId === userId,
});

module.exports = { listRooms, createRoom, getRoom, joinRoom, leaveRoom, deleteRoom, getRoomMembers };
