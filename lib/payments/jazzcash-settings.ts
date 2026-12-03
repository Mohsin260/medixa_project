import { db } from '@/lib/db';

/**
 * Store owner switch (admin settings). Missing rows default to enabled so a
 * fresh database does not silently disable a configured gateway. If the
 * settings table cannot be read, the credential check remains authoritative.
 */
export async function isJazzCashEnabled(): Promise<boolean> {
  try {
    const row = await db.storeSetting.findUnique({ where: { key: 'jazzcashEnabled' } });
    return row?.value !== false;
  } catch {
    return true;
  }
}
