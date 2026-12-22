import { registerLocationPayload } from './register-location';

describe('registerLocationPayload (#446)', () => {
  it('labels a picked mandal centre as mandal precision, never exact', () => {
    expect(registerLocationPayload({
      lat: 17.14, lng: 79.62, label: 'Suryapet', source: 'mandal',
    })).toEqual({
      lat: 17.14, lng: 79.62, mandal: 'Suryapet', location_precision: 'mandal',
    });
  });

  it('labels a GPS pin exact and keeps the nearest mandal name', () => {
    expect(registerLocationPayload({
      lat: 17.1405, lng: 79.6225, label: 'Suryapet', source: 'gps',
    })).toEqual({
      lat: 17.1405, lng: 79.6225, mandal: 'Suryapet', location_precision: 'exact',
    });
  });
});
