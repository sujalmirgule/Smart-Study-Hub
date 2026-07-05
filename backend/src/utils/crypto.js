/**
 * src/utils/crypto.js
 * Room code generation and other crypto utilities.
 */
const { randomBytes } = require('crypto');

/**
 * Generates a unique room code like "PHY-4821"
 * @param {string} subjectPrefix - first 3 chars of subject
 * @returns {string}
 */
const generateRoomCode = (subjectPrefix = 'STD') => {
  const prefix = subjectPrefix.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
  const num    = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
};

/**
 * Generates a cryptographically random token string.
 * @param {number} bytes
 * @returns {string}
 */
const generateToken = (bytes = 32) => randomBytes(bytes).toString('hex');

module.exports = { generateRoomCode, generateToken };
