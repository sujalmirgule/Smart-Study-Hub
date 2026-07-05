/**
 * src/services/planner.service.js
 */
const prisma = require('../lib/prisma');

const MAX_BLOCKS_PER_DAY = 12;

const getSubjectCls = (subject) => {
  const map = {
    Mathematics: 'block-math',
    Physics:     'block-phy',
    Chemistry:   'block-chem',
    English:     'block-eng',
  };
  return map[subject] || 'block-default';
};

const getPlanner = async (userId) => {
  const blocks = await prisma.plannerBlock.findMany({
    where:   { userId },
    orderBy: [{ day: 'asc' }, { time: 'asc' }],
  });
  // Group by day
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const grouped = {};
  days.forEach((d) => { grouped[d] = []; });
  blocks.forEach((b) => { grouped[b.day]?.push(b); });
  return grouped;
};

const createBlock = async (userId, data) => {
  const dayCount = await prisma.plannerBlock.count({ where: { userId, day: data.day } });
  if (dayCount >= MAX_BLOCKS_PER_DAY) {
    const err = new Error(`Max ${MAX_BLOCKS_PER_DAY} planner blocks per day`);
    err.statusCode = 400; throw err;
  }
  return prisma.plannerBlock.create({
    data: {
      ...data,
      userId,
      cls: data.cls || getSubjectCls(data.subject),
    },
  });
};

const updateBlock = async (userId, id, data) => {
  const block = await prisma.plannerBlock.findFirst({ where: { id, userId } });
  if (!block) { const err = new Error('Block not found'); err.statusCode = 404; throw err; }

  // If changing day+time, check for uniqueness
  if (data.day || data.time) {
    const newDay  = data.day  || block.day;
    const newTime = data.time || block.time;
    const conflict = await prisma.plannerBlock.findFirst({
      where: { userId, day: newDay, time: newTime, NOT: { id } },
    });
    if (conflict) {
      const err = new Error(`A block already exists at ${newDay} ${newTime}`);
      err.statusCode = 409; throw err;
    }
  }

  if (data.subject && !data.cls) data.cls = getSubjectCls(data.subject);
  return prisma.plannerBlock.update({ where: { id }, data });
};

const deleteBlock = async (userId, id) => {
  const block = await prisma.plannerBlock.findFirst({ where: { id, userId } });
  if (!block) { const err = new Error('Block not found'); err.statusCode = 404; throw err; }
  await prisma.plannerBlock.delete({ where: { id } });
};

module.exports = { getPlanner, createBlock, updateBlock, deleteBlock };
