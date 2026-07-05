/**
 * setup-db.js — Automated database setup helper
 * Run AFTER PostgreSQL is installed:  node setup-db.js
 * 
 * This script:
 *  1. Tests the database connection
 *  2. Runs Prisma migrations
 *  3. Seeds initial data
 */

const { execSync } = require('child_process');
const path = require('path');

function run(label, cmd) {
  process.stdout.write(`\n⏳ ${label}...`);
  try {
    const out = execSync(cmd, { encoding: 'utf8', stdio: 'pipe', cwd: __dirname });
    console.log(' ✅ Done');
    if (out.trim()) console.log('   ', out.trim().split('\n').slice(0, 3).join('\n    '));
    return true;
  } catch (e) {
    console.log(' ❌ FAILED');
    const msg = (e.stdout || '') + (e.stderr || '');
    console.log('   ', msg.trim().split('\n').slice(0, 5).join('\n    '));
    return false;
  }
}

(async () => {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  Smart Study Hub — Database Setup');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // Step 1: Test connection
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  process.stdout.write('\n⏳ Testing database connection...');
  try {
    await prisma.$connect();
    console.log(' ✅ Connected to PostgreSQL');
    await prisma.$disconnect();
  } catch (e) {
    console.log(' ❌ FAILED');
    console.log('\n  Error:', e.message);
    console.log('\n  ► Make sure PostgreSQL is running and smart_study_hub database exists');
    console.log('  ► Check DATABASE_URL in backend/.env');
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    process.exit(1);
  }

  // Step 2: Migrate
  const migrated = run('Running Prisma migrations', 'npx prisma migrate deploy');
  if (!migrated) {
    // Try dev if deploy fails
    run('Running Prisma migrate dev (fallback)', 'npx prisma migrate dev --name init');
  }

  // Step 3: Seed
  run('Seeding database', 'node prisma/seed.js');

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  ✅ Database setup complete!');
  console.log('  Now run: npm run dev');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
})();
