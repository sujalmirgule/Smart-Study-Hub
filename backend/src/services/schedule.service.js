/**
 * src/services/schedule.service.js
 */
const prisma                  = require('../lib/prisma');
const { getPaginationParams } = require('./task.service');

const listSchedule = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { userId };
  if (query.day) where.day = query.day;

  const [items, total] = await prisma.$transaction([
    prisma.scheduleItem.findMany({
      where,
      skip,
      take:    limit,
      orderBy: { time: 'asc' },
    }),
    prisma.scheduleItem.count({ where }),
  ]);

  return { items, page, limit, total };
};

const createItem = async (userId, data) => {
  return prisma.scheduleItem.create({ data: { ...data, userId } });
};

const getItem = async (userId, id) => {
  const item = await prisma.scheduleItem.findFirst({ where: { id, userId } });
  if (!item) { const err = new Error('Schedule item not found'); err.statusCode = 404; throw err; }
  return item;
};

const updateItem = async (userId, id, data) => {
  await getItem(userId, id);
  return prisma.scheduleItem.update({ where: { id }, data });
};

const deleteItem = async (userId, id) => {
  await getItem(userId, id);
  await prisma.scheduleItem.delete({ where: { id } });
};

module.exports = { listSchedule, createItem, getItem, updateItem, deleteItem };
