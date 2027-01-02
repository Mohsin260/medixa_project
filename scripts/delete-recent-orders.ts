/**
 * Preview or delete orders from Postgres.
 *
 * Modes:
 *   Default (keep recent N, delete older):
 *     npx tsx scripts/delete-recent-orders.ts --keep-recent 2           # Dry run
 *     npx tsx scripts/delete-recent-orders.ts --keep-recent 2 --confirm # Delete all except newest 2
 */
import 'dotenv/config';
import { db } from '../lib/db';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function main() {
  const keepRecent = Math.max(0, Number(arg('keep-recent') ?? '2'));
  const confirm = hasFlag('confirm');

  const allOrders = await db.order.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      shipFullName: true,
      status: true,
      total: true,
      createdAt: true,
      _count: { select: { items: true, transactions: true } },
    },
  });

  if (allOrders.length === 0) {
    console.log('No orders found in the database.');
    return;
  }

  const toKeep = allOrders.slice(0, keepRecent);
  const toDelete = allOrders.slice(keepRecent);

  console.log(`Total orders in DB: ${allOrders.length}`);
  console.log(`\nKEEPING newest ${toKeep.length} order(s):`);
  console.table(
    toKeep.map((o) => ({
      orderNumber: o.orderNumber,
      customer: o.shipFullName,
      email: o.email,
      status: o.status,
      total: Number(o.total),
      createdAt: o.createdAt.toISOString(),
    })),
  );

  if (toDelete.length === 0) {
    console.log('\nNothing to delete — there are no older orders.');
    return;
  }

  console.log(`\nWOULD DELETE ${toDelete.length} older order(s):`);
  console.table(
    toDelete.map((o) => ({
      orderNumber: o.orderNumber,
      customer: o.shipFullName,
      email: o.email,
      status: o.status,
      total: Number(o.total),
      items: o._count.items,
      transactions: o._count.transactions,
      createdAt: o.createdAt.toISOString(),
    })),
  );

  if (!confirm) {
    console.log('\nDry run only — nothing was deleted. Re-run with --confirm to delete the older orders above.');
    return;
  }

  const ids = toDelete.map((o) => o.id);
  const result = await db.order.deleteMany({
    where: { id: { in: ids } },
  });

  console.log(`\n✔ Deleted ${result.count} older order(s) (cascaded items & transactions). Kept newest ${toKeep.length}.`);
}

main()
  .catch((err) => {
    console.error('✖', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
