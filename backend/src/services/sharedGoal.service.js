/**
 * src/services/sharedGoal.service.js
 *
 * Shared goals can be associated with a group (groupId) or standalone (userId-based).
 * We allow both modes for flexibility: if groupId is provided and user is a member,
 * we attach it to that group. Otherwise we store it as a standalone goal.
 */
const prisma                  = require('../lib/prisma');
const { getPaginationParams } = require('./task.service');

const listGoals = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);

  // Get group IDs the user belongs to (may be empty)
  const memberships = await prisma.groupMember.findMany({ where: { userId }, select: { groupId: true } });
  const groupIds    = memberships.map((m) => m.groupId);

  // List goals from all groups the user participates in (empty array → no results, not an error)
  if (groupIds.length === 0) return { goals: [], page, limit, total: 0 };

  const where = { groupId: { in: groupIds } };
  const [goals, total] = await prisma.$transaction([
    prisma.sharedGoal.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.sharedGoal.count({ where }),
  ]);
  return { goals, page, limit, total };
};

const createGoal = async (userId, data) => {
  const { groupId, ...goalData } = data;

  // If groupId is provided, verify membership; otherwise create in user's first group or skip
  if (groupId) {
    const member = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!member) {
      // User not a member — find their first group as fallback
      const firstMembership = await prisma.groupMember.findFirst({ where: { userId } });
      if (!firstMembership) {
        const err = new Error('Create a study group first before adding shared goals');
        err.statusCode = 403; throw err;
      }
      return prisma.sharedGoal.create({ data: { ...goalData, groupId: firstMembership.groupId } });
    }
    return prisma.sharedGoal.create({ data: { ...goalData, groupId } });
  }

  // No groupId supplied — use user's first group automatically
  const firstMembership = await prisma.groupMember.findFirst({ where: { userId } });
  if (!firstMembership) {
    const err = new Error('Create a study group first before adding shared goals');
    err.statusCode = 403; throw err;
  }
  return prisma.sharedGoal.create({ data: { ...goalData, groupId: firstMembership.groupId } });
};

const updateProgress = async (userId, goalId, pct) => {
  const goal = await prisma.sharedGoal.findUnique({ where: { id: goalId } });
  if (!goal) { const err = new Error('Goal not found'); err.statusCode = 404; throw err; }

  // Verify user is a member of the group (or goal's group has the user as member)
  const member = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: goal.groupId, userId } },
  });
  if (!member) { const err = new Error('Not a group member'); err.statusCode = 403; throw err; }

  return prisma.sharedGoal.update({ where: { id: goalId }, data: { pct: Math.min(100, Math.max(0, pct)) } });
};

const deleteGoal = async (userId, goalId) => {
  const goal = await prisma.sharedGoal.findUnique({ where: { id: goalId }, include: { group: true } });
  if (!goal) { const err = new Error('Goal not found'); err.statusCode = 404; throw err; }
  if (goal.group.hostId !== userId) { const err = new Error('Only group host can delete goals'); err.statusCode = 403; throw err; }
  await prisma.sharedGoal.delete({ where: { id: goalId } });
};

module.exports = { listGoals, createGoal, updateProgress, deleteGoal };
