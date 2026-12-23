// Village identity for checkout (#420). The picked village must reach the
// delivery-fee quote and the order, or the backend falls back to the
// profile village / distance 0 from the shop while the screen shows the
// new pick. Live village IDs are `v-<mandal>-<village>` slugs, not UUIDs.
// No React/native imports so this is unit-testable.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIVE_SLUG = /^v-[a-z0-9]+(?:-[a-z0-9]+)+$/;

/** Village ID safe to send to the live backend, or undefined. Demo ids
 *  (`v1`) and empty/unknown values are dropped, never sent. */
export function villageIdToSend(id: string | null | undefined): string | undefined {
  const value = (id ?? '').trim();
  return UUID.test(value) || LIVE_SLUG.test(value) ? value : undefined;
}

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export interface VillageRef { id: string; name: string; mandal: string; }

/**
 * Backend ID for a manually picked mandal+village, matched on both (the
 * same village name exists in several mandals). '' when unresolved
 * (offline / list not loaded yet) — callers store '' so a stale ID from
 * an earlier pick can never survive a new pick.
 */
export function resolveVillageId(
  villages: readonly VillageRef[], mandal: string, village: string,
): string {
  const hit = villages.find(
    (v) => norm(v.mandal) === norm(mandal) && norm(v.name) === norm(village),
  );
  return hit ? villageIdToSend(hit.id) ?? '' : '';
}

/**
 * Village ID to keep after login: a location the farmer already picked
 * as a guest (manual or GPS) wins over the account's stored village, so
 * the ID always matches the village on screen. With no pick yet, adopt
 * the account village so the fee quote has a real destination.
 */
export function loginVillageId(
  session: { villageId: string; locationSource: string | null },
  accountVillageId: string | null | undefined,
): string {
  if (session.locationSource) return session.villageId;
  return villageIdToSend(accountVillageId) ?? session.villageId;
}
