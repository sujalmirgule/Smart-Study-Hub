/**
 * src/services/subject.service.js
 */
const prisma = require('../lib/prisma');

const listSubjects = async (userId) => {
  return prisma.subject.findMany({
    where:   { userId },
    orderBy: { name: 'asc' },
  });
};

const createSubject = async (userId, data) => {
  return prisma.subject.create({
    data: { ...data, userId },
  });
};

const getSubject = async (userId, id) => {
  const subject = await prisma.subject.findFirst({ where: { id, userId } });
  if (!subject) { const err = new Error('Subject not found'); err.statusCode = 404; throw err; }
  return subject;
};

const updateSubject = async (userId, id, data) => {
  await getSubject(userId, id);
  return prisma.subject.update({ where: { id }, data });
};

const deleteSubject = async (userId, id) => {
  await getSubject(userId, id);
  await prisma.subject.delete({ where: { id } });
};

module.exports = { listSubjects, createSubject, getSubject, updateSubject, deleteSubject };
