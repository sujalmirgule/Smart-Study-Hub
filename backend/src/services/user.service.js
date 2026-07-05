/**
 * src/services/user.service.js
 */
const prisma           = require('../lib/prisma');
const { deriveAvatar } = require('./auth.service');

const getMe = async (userId) => {
  const user = await prisma.user.findUniqueOrThrow({
    where:   { id: userId },
    include: { settings: true },
  });
  const { passwordHash, ...safeUser } = user;
  return { ...safeUser, avatar: deriveAvatar(user.name) };
};

const updateMe = async (userId, data) => {
  const user = await prisma.user.update({
    where: { id: userId },
    data,
  });
  const { passwordHash, ...safeUser } = user;
  return { ...safeUser, avatar: deriveAvatar(user.name) };
};

const getSettings = async (userId) => {
  let settings = await prisma.userSettings.findUnique({ where: { userId } });
  if (!settings) {
    settings = await prisma.userSettings.create({ data: { userId } });
  }
  return settings;
};

const updateSettings = async (userId, data) => {
  const settings = await prisma.userSettings.upsert({
    where:  { userId },
    update: data,
    create: { userId, ...data },
  });
  return settings;
};

const pingUsage = async (userId, data) => {
  const incrementMinutes = data.incrementMinutes || 1;
  return prisma.userStats.upsert({
    where: { userId },
    update: { websiteUsageMins: { increment: incrementMinutes } },
    create: { userId, websiteUsageMins: incrementMinutes }
  });
};

module.exports = { getMe, updateMe, getSettings, updateSettings, pingUsage };
