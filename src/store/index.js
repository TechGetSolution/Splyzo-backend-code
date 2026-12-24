'use strict';
// DB_MODE=memory (default, demo) ya DB_MODE=prisma (PostgreSQL).
const { MemoryStore } = require('./memoryStore');

const DB_MODE = (process.env.DB_MODE || 'memory').toLowerCase();

function createStore() {
  if (DB_MODE === 'prisma') {
    const { PrismaStore } = require('./prismaStore');
    return new PrismaStore();
  }
  if (DB_MODE !== 'memory') {
    throw new Error(`DB_MODE galat hai: "${DB_MODE}". Sirf "memory" ya "prisma" chalega.`);
  }
  return new MemoryStore();
}

module.exports = { DB_MODE, store: createStore() };
