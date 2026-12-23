import { loginVillageId, resolveVillageId, villageIdToSend } from './villageId';

const VILLAGES = [
  { id: 'v-ananthagiri-chanupally', name: 'Chanupally', mandal: 'Ananthagiri' },
  { id: 'v-mothey-sarvaram', name: 'Sarvaram', mandal: 'Mothey' },
  { id: 'v-chilkur-sarvaram', name: 'Sarvaram', mandal: 'Chilkur' },
];

describe('villageIdToSend (#420)', () => {
  it('accepts live slug ids and UUIDs', () => {
    expect(villageIdToSend('v-ananthagiri-chanupally')).toBe('v-ananthagiri-chanupally');
    expect(villageIdToSend('123e4567-e89b-12d3-a456-426614174000'))
      .toBe('123e4567-e89b-12d3-a456-426614174000');
  });

  it('drops demo, empty and malformed ids', () => {
    expect(villageIdToSend('v1')).toBeUndefined();
    expect(villageIdToSend('')).toBeUndefined();
    expect(villageIdToSend(null)).toBeUndefined();
    expect(villageIdToSend(undefined)).toBeUndefined();
    expect(villageIdToSend('v-')).toBeUndefined();
  });
});

describe('resolveVillageId (#420)', () => {
  it('resolves a picked mandal+village to its backend id', () => {
    expect(resolveVillageId(VILLAGES, 'Ananthagiri', 'Chanupally'))
      .toBe('v-ananthagiri-chanupally');
  });

  it('same village name in two mandals resolves by mandal', () => {
    expect(resolveVillageId(VILLAGES, 'Chilkur', 'Sarvaram')).toBe('v-chilkur-sarvaram');
    expect(resolveVillageId(VILLAGES, ' mothey ', ' sarvaram ')).toBe('v-mothey-sarvaram');
  });

  it('unresolved pick returns empty so no stale id survives', () => {
    expect(resolveVillageId(VILLAGES, 'Kodad', 'Kodad')).toBe('');
    expect(resolveVillageId([], 'Ananthagiri', 'Chanupally')).toBe('');
  });
});

describe('loginVillageId (#420)', () => {
  it('guest pick wins over the account village', () => {
    expect(loginVillageId(
      { villageId: 'v-ananthagiri-chanupally', locationSource: 'manual' },
      'v-mothey-sarvaram',
    )).toBe('v-ananthagiri-chanupally');
    // GPS pick cleared the id; login must not resurrect the old village.
    expect(loginVillageId({ villageId: '', locationSource: 'gps' }, 'v-mothey-sarvaram'))
      .toBe('');
  });

  it('adopts the account village when nothing was picked', () => {
    expect(loginVillageId({ villageId: '', locationSource: null }, 'v-mothey-sarvaram'))
      .toBe('v-mothey-sarvaram');
    expect(loginVillageId({ villageId: '', locationSource: null }, null)).toBe('');
  });
});
