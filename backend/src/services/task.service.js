/**
 * src/services/task.service.js
 */
const prisma = require('../lib/prisma');

const getPaginationParams = (query) => {
  const page  = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
  const skip  = (page - 1) * limit;
  return { page, limit, skip };
};

const listTasks = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { userId };
  if (query.done !== undefined) where.done = query.done === 'true';
  if (query.priority) where.priority = query.priority;
  if (query.subject)  where.subject  = query.subject;

  const [tasks, total] = await prisma.$transaction([
    prisma.task.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.task.count({ where }),
  ]);

  return { tasks, page, limit, total };
};

const createTask = async (userId, data) => {
  return prisma.task.create({
    data: { ...data, userId, due: data.due ? new Date(data.due) : null },
  });
};

const getTask = async (userId, id) => {
  const task = await prisma.task.findFirst({ where: { id, userId } });
  if (!task) {
    const err = new Error('Task not found'); err.statusCode = 404; throw err;
  }
  return task;
};

const updateTask = async (userId, id, data) => {
  await getTask(userId, id);
  const update = { ...data };
  if (data.due !== undefined) update.due = data.due ? new Date(data.due) : null;
  // Sync status and progress with done flag
  if (data.done === true)  { update.status = 'done';    update.progress = 100; }
  if (data.done === false && data.status === 'done') { update.status = 'pending'; }
  return prisma.task.update({ where: { id }, data: update });
};

const toggleTask = async (userId, id) => {
  const task = await getTask(userId, id);
  const done = !task.done;
  return prisma.task.update({
    where: { id },
    data:  {
      done,
      status:   done ? 'done' : 'pending',
      progress: done ? 100 : task.progress,
    },
  });
};

const deleteTask = async (userId, id) => {
  await getTask(userId, id);
  await prisma.task.delete({ where: { id } });
};

module.exports = { listTasks, createTask, getTask, updateTask, toggleTask, deleteTask, getPaginationParams };
