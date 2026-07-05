/**
 * src/services/friend.service.js
 */
const prisma = require('../lib/prisma');

const sendRequest = async (senderId, receiverEmail) => {
  const receiver = await prisma.user.findUnique({ where: { email: receiverEmail } });
  if (!receiver) { const err = new Error('User not found'); err.statusCode = 404; throw err; }
  if (receiver.id === senderId) { const err = new Error('Cannot send request to yourself'); err.statusCode = 400; throw err; }

  // Check existing friendship
  const existing = await prisma.friendship.findFirst({
    where: { OR: [{ user1Id: senderId, user2Id: receiver.id }, { user1Id: receiver.id, user2Id: senderId }] },
  });
  if (existing) { const err = new Error('Already friends'); err.statusCode = 409; throw err; }

  // Check existing pending request
  const pending = await prisma.friendRequest.findUnique({
    where: { senderId_receiverId: { senderId, receiverId: receiver.id } },
  });
  if (pending) { const err = new Error('Request already sent'); err.statusCode = 409; throw err; }

  return prisma.friendRequest.create({ data: { senderId, receiverId: receiver.id } });
};

const listRequests = async (userId) => {
  return prisma.friendRequest.findMany({
    where:   { receiverId: userId, status: 'pending' },
    include: { sender: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });
};

const acceptRequest = async (userId, requestId) => {
  const req = await prisma.friendRequest.findFirst({ where: { id: requestId, receiverId: userId, status: 'pending' } });
  if (!req) { const err = new Error('Request not found'); err.statusCode = 404; throw err; }

  // Ensure canonical order (user1Id < user2Id alphabetically)
  const [user1Id, user2Id] = [req.senderId, req.receiverId].sort();

  await prisma.$transaction([
    prisma.friendRequest.update({ where: { id: requestId }, data: { status: 'accepted' } }),
    prisma.friendship.create({ data: { user1Id, user2Id } }),
  ]);
};

const rejectRequest = async (userId, requestId) => {
  const req = await prisma.friendRequest.findFirst({ where: { id: requestId, receiverId: userId, status: 'pending' } });
  if (!req) { const err = new Error('Request not found'); err.statusCode = 404; throw err; }
  await prisma.friendRequest.update({ where: { id: requestId }, data: { status: 'rejected' } });
};

const listFriends = async (userId) => {
  const friendships = await prisma.friendship.findMany({
    where:   { OR: [{ user1Id: userId }, { user2Id: userId }] },
    include: {
      user1: { select: { id: true, name: true, email: true, role: true } },
      user2: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  return friendships.map((f) => (f.user1Id === userId ? f.user2 : f.user1));
};

const removeFriend = async (userId, friendId) => {
  const friendship = await prisma.friendship.findFirst({
    where: { OR: [{ user1Id: userId, user2Id: friendId }, { user1Id: friendId, user2Id: userId }] },
  });
  if (!friendship) { const err = new Error('Friendship not found'); err.statusCode = 404; throw err; }
  await prisma.friendship.delete({ where: { id: friendship.id } });
};

module.exports = { sendRequest, listRequests, acceptRequest, rejectRequest, listFriends, removeFriend };
