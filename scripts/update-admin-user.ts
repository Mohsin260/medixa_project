/**
 * Update an existing Medixa user's name, email, and/or password directly in Postgres
 * (both Neon Auth `neon_auth` schema and Prisma `public."User"` table).
 *
 * Usage:
 *   npx tsx scripts/update-admin-user.ts \
 *     --current-email old@medixa.pk \
 *     --name "New Admin Name" \
 *     --new-email new@medixa.pk \
 *     --password "NewStrong!Password"
 *
 * Optional:
 *   --list      List users in neon_auth."user" (id, name, email, role) and exit.
 *   --dry-run   Preview changes without writing to the database.
 */
import 'dotenv/config';
import { hashPassword } from 'better-auth/crypto';
import { db } from '../lib/db';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function main() {
  if (hasFlag('list')) {
    const users = await db.$queryRaw<
      Array<{ id: string; name: string | null; email: string; role: string | null }>
    >`SELECT id, name, email, role FROM neon_auth."user" ORDER BY "createdAt" DESC`;
    console.table(users);
    return;
  }

  const currentEmail = arg('current-email')?.trim().toLowerCase();
  const newName = arg('name')?.trim();
  const newEmail = arg('new-email')?.trim().toLowerCase();
  const newPassword = arg('password');
  const dryRun = hasFlag('dry-run');

  if (!currentEmail) {
    throw new Error(
      'Missing --current-email. Usage: npx tsx scripts/update-admin-user.ts --current-email old@medixa.pk [--name "New Name"] [--new-email new@medixa.pk] [--password "New!Pass"] [--dry-run]',
    );
  }

  if (!newName && !newEmail && !newPassword) {
    throw new Error('Provide at least one field to update: --name, --new-email, or --password.');
  }

  if (newPassword && newPassword.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  // 1. Find user in Neon Auth
  const neonUsers = await db.$queryRaw<
    Array<{ id: string; name: string | null; email: string; role: string | null }>
  >`SELECT id, name, email, role FROM neon_auth."user" WHERE LOWER(email) = ${currentEmail} LIMIT 1`;

  if (neonUsers.length === 0) {
    throw new Error(`No user found in neon_auth."user" with email: ${currentEmail}`);
  }

  const neonUser = neonUsers[0];

  // 2. Check collision if changing email
  if (newEmail && newEmail !== currentEmail) {
    const existingNeon = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM neon_auth."user" WHERE LOWER(email) = ${newEmail} LIMIT 1
    `;
    if (existingNeon.length > 0) {
      throw new Error(`Cannot change email: ${newEmail} already exists in neon_auth."user".`);
    }

    const existingPrisma = await db.user.findUnique({ where: { email: newEmail } });
    if (existingPrisma) {
      throw new Error(`Cannot change email: ${newEmail} already exists in public."User".`);
    }
  }

  console.log('Found user:');
  console.log(`  id:    ${neonUser.id}`);
  console.log(`  name:  ${neonUser.name ?? '(none)'}`);
  console.log(`  email: ${neonUser.email}`);
  console.log(`  role:  ${neonUser.role ?? '(none)'}`);

  console.log('\nPlanned updates:');
  if (newName) console.log(`  name     -> ${newName}`);
  if (newEmail) console.log(`  email    -> ${newEmail}`);
  if (newPassword) console.log('  password -> (will be hashed with Better Auth scrypt)');

  if (dryRun) {
    console.log('\nDry run complete — no database changes were made.');
    return;
  }

  // 3. Update neon_auth."user"
  if (newName && newEmail) {
    await db.$executeRaw`
      UPDATE neon_auth."user"
      SET name = ${newName}, email = ${newEmail}, "emailVerified" = true
      WHERE id = ${neonUser.id}
    `;
  } else if (newName) {
    await db.$executeRaw`
      UPDATE neon_auth."user"
      SET name = ${newName}
      WHERE id = ${neonUser.id}
    `;
  } else if (newEmail) {
    await db.$executeRaw`
      UPDATE neon_auth."user"
      SET email = ${newEmail}, "emailVerified" = true
      WHERE id = ${neonUser.id}
    `;
  }

  // 4. Update neon_auth.account password (credential provider)
  if (newPassword) {
    const hashed = await hashPassword(newPassword);
    const updatedCount = await db.$executeRaw`
      UPDATE neon_auth.account
      SET password = ${hashed}
      WHERE "userId" = ${neonUser.id} AND "providerId" = 'credential'
    `;
    if (updatedCount === 0) {
      console.warn(
        '⚠ Warning: No credential row found in neon_auth.account for this user. Password was not updated.',
      );
    } else {
      console.log('✔ Password updated in neon_auth.account');
    }
  }

  // 5. Update Prisma public."User" table to stay in sync
  if (newName || newEmail) {
    const prismaData: { name?: string; email?: string } = {};
    if (newName) prismaData.name = newName;
    if (newEmail) prismaData.email = newEmail;

    const prismaUpdated = await db.user.updateMany({
      where: { email: currentEmail },
      data: prismaData,
    });
    console.log(`✔ Updated ${prismaUpdated.count} row(s) in public."User"`);
  }

  // 6. Clear existing sessions so the user signs in fresh with updated credentials
  if (newEmail || newPassword) {
    const deletedSessions = await db.$executeRaw`
      DELETE FROM neon_auth.session WHERE "userId" = ${neonUser.id}
    `;
    console.log(`✔ Cleared ${deletedSessions} active session(s)`);
  }

  console.log('\n✔ Done! User updated successfully.');
}

main()
  .catch((err) => {
    console.error('✖', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
