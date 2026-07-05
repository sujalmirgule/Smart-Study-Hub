/**
 * src/services/group.service.js
 */
const prisma                  = require('../lib/prisma');
const { getPaginationParams } = require('./task.service');

const MAX_GROUPS_PER_USER = 20;
const MAX_MEMBERS         = 30;

const listGroups = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const membershipIds = await prisma.groupMember.findMany({
    where:  { userId },
    select: { groupId: true },
  });
  const groupIds = membershipIds.map((m) => m.groupId);

  const where = { id: { in: groupIds } };
  const [groups, total] = await prisma.$transaction([
    prisma.group.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { createdAt: 'desc' },
      include: {
        members: { include: { user: { select: { id: true, name: true } } } },
        sharedGoals: { select: { id: true } },
      },
    }),
    prisma.group.count({ where }),
  ]);
  return { groups: groups.map(decorateGroup), page, limit, total };
};

const createGroup = async (userId, data) => {
  const myGroups = await prisma.groupMember.count({ where: { userId } });
  if (myGroups >= MAX_GROUPS_PER_USER) {
    const err = new Error(`You can be in at most ${MAX_GROUPS_PER_USER} groups`);
    err.statusCode = 400; throw err;
  }

  const group = await prisma.group.create({
    data: {
      ...data,
      hostId:  userId,
      members: { create: { userId } },
    },
    include: {
      members: { include: { user: { select: { id: true, name: true } } } },
      sharedGoals: { select: { id: true } },
    },
  });
  return decorateGroup(group);
};

const getGroup = async (id) => {
  const group = await prisma.group.findUnique({
    where:   { id },
    include: {
      members: { include: { user: { select: { id: true, name: true } } } },
      sharedGoals: { select: { id: true } },
    },
  });
  if (!group) { const err = new Error('Group not found'); err.statusCode = 404; throw err; }
  return decorateGroup(group);
};

const inviteMember = async (groupId, hostId, { userId, email }) => {
  const group = await prisma.group.findUnique({ where: { id: groupId }, include: { members: true } });
  if (!group) { const err = new Error('Group not found'); err.statusCode = 404; throw err; }
  if (group.hostId !== hostId) { const err = new Error('Only host can invite'); err.statusCode = 403; throw err; }
  if (group.members.length >= MAX_MEMBERS) {
    const err = new Error(`Groups can have at most ${MAX_MEMBERS} members`);
    err.statusCode = 400; throw err;
  }

  let targetUser;
  if (userId) {
    targetUser = await prisma.user.findUnique({ where: { id: userId } });
  } else if (email) {
    targetUser = await prisma.user.findUnique({ where: { email } });
  }
  if (!targetUser) { const err = new Error('User not found'); err.statusCode = 404; throw err; }

  const alreadyMember = group.members.some((m) => m.userId === targetUser.id);
  if (alreadyMember) { const err = new Error('User is already a member'); err.statusCode = 409; throw err; }

  const myGroups = await prisma.groupMember.count({ where: { userId: targetUser.id } });
  if (myGroups >= MAX_GROUPS_PER_USER) {
    const err = new Error('User is already in max groups'); err.statusCode = 400; throw err;
  }

  await prisma.groupMember.create({ data: { groupId, userId: targetUser.id } });
  return getGroup(groupId);
};

const deleteGroup = async (userId, groupId) => {
  const group = await prisma.group.findUnique({ where: { id: groupId } });
  if (!group) { const err = new Error('Group not found'); err.statusCode = 404; throw err; }
  if (group.hostId !== userId) { const err = new Error('Only host can delete group'); err.statusCode = 403; throw err; }
  // Cascade deletes members and shared goals via Prisma relations
  await prisma.group.delete({ where: { id: groupId } });
};

const getMembers = async (groupId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const [members, total] = await prisma.$transaction([
    prisma.groupMember.findMany({
      where:   { groupId },
      skip,
      take:    limit,
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.groupMember.count({ where: { groupId } }),
  ]);
  return { members, page, limit, total };
};

const decorateGroup = (group) => ({
  ...group,
  memberCount: group.members?.length || 0,
  goals:       group.sharedGoals?.length || 0,
});

module.exports = { listGroups, createGroup, getGroup, inviteMember, deleteGroup, getMembers };
