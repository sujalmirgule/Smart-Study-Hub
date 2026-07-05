/**
 * src/services/note.service.js
 */
const prisma                  = require('../lib/prisma');
const { getPaginationParams } = require('./task.service');

const MAX_NOTES  = 200;
const MAX_PINNED = 5;

const listNotes = async (userId, query) => {
  const { page, limit, skip } = getPaginationParams(query);
  const [notes, total] = await prisma.$transaction([
    prisma.note.findMany({
      where:   { userId },
      skip,
      take:    limit,
      orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
    }),
    prisma.note.count({ where: { userId } }),
  ]);
  return { notes, page, limit, total };
};

const createNote = async (userId, data) => {
  const count = await prisma.note.count({ where: { userId } });
  if (count >= MAX_NOTES) {
    const err = new Error(`You can have at most ${MAX_NOTES} notes`);
    err.statusCode = 400; throw err;
  }
  if (data.pinned) {
    const pinnedCount = await prisma.note.count({ where: { userId, pinned: true } });
    if (pinnedCount >= MAX_PINNED) {
      const err = new Error(`You can pin at most ${MAX_PINNED} notes`);
      err.statusCode = 400; throw err;
    }
  }
  return prisma.note.create({ data: { ...data, userId } });
};

const getNote = async (userId, id) => {
  const note = await prisma.note.findFirst({ where: { id, userId } });
  if (!note) { const err = new Error('Note not found'); err.statusCode = 404; throw err; }
  return note;
};

const updateNote = async (userId, id, data) => {
  await getNote(userId, id);
  if (data.pinned) {
    const pinnedCount = await prisma.note.count({ where: { userId, pinned: true, NOT: { id } } });
    if (pinnedCount >= MAX_PINNED) {
      const err = new Error(`You can pin at most ${MAX_PINNED} notes`);
      err.statusCode = 400; throw err;
    }
  }
  return prisma.note.update({ where: { id }, data });
};

const togglePin = async (userId, id) => {
  const note = await getNote(userId, id);
  if (!note.pinned) {
    const pinnedCount = await prisma.note.count({ where: { userId, pinned: true } });
    if (pinnedCount >= MAX_PINNED) {
      const err = new Error(`You can pin at most ${MAX_PINNED} notes`);
      err.statusCode = 400; throw err;
    }
  }
  return prisma.note.update({ where: { id }, data: { pinned: !note.pinned } });
};

const deleteNote = async (userId, id) => {
  await getNote(userId, id);
  await prisma.note.delete({ where: { id } });
};

module.exports = { listNotes, createNote, getNote, updateNote, togglePin, deleteNote };
