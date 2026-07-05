/**
 * src/services/assignment.service.js
 */
const prisma = require('../lib/prisma');
const { getPaginationParams } = require('./task.service');

const listAssignments = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const where = { userId };
  if (query.status)    where.status    = query.status;
  if (query.subject)   where.subject   = query.subject;
  if (query.subjectId) where.subjectId = query.subjectId;

  const [assignments, total] = await prisma.$transaction([
    prisma.assignment.findMany({ where, skip, take: limit, orderBy: { dueDate: 'asc' } }),
    prisma.assignment.count({ where }),
  ]);
  return { assignments, page, limit, total };
};

const createAssignment = async (userId, data) => {
  return prisma.assignment.create({
    data: {
      ...data,
      userId,
      assignedDate: data.assignedDate ? new Date(data.assignedDate) : null,
      dueDate:      data.dueDate      ? new Date(data.dueDate)      : null,
    },
  });
};

const getAssignment = async (userId, id) => {
  const a = await prisma.assignment.findFirst({ where: { id, userId } });
  if (!a) { const err = new Error('Assignment not found'); err.statusCode = 404; throw err; }
  return a;
};

const updateAssignment = async (userId, id, data) => {
  await getAssignment(userId, id);
  const update = { ...data };
  if (data.assignedDate !== undefined) update.assignedDate = data.assignedDate ? new Date(data.assignedDate) : null;
  if (data.dueDate      !== undefined) update.dueDate      = data.dueDate      ? new Date(data.dueDate)      : null;
  return prisma.assignment.update({ where: { id }, data: update });
};

const deleteAssignment = async (userId, id) => {
  await getAssignment(userId, id);
  await prisma.assignment.delete({ where: { id } });
};

module.exports = { listAssignments, createAssignment, getAssignment, updateAssignment, deleteAssignment };
