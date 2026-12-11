import { describe, expect, it } from 'vitest';
import { mapDatabaseError } from '../src/utils/databaseError.js';

describe('mapDatabaseError', () => {
  it('maps row-level security rejections to forbidden errors', () => {
    const result = mapDatabaseError({
      code: '42501',
      message: 'new row violates row-level security policy for table "profiles"',
    });

    expect(result.statusCode).toBe(403);
    expect(result.code).toBe('FORBIDDEN');
    expect(result.message).toBe('Row-level security policy denied this operation');
  });

  it('reports missing SQL grants as a server permission error', () => {
    const result = mapDatabaseError({ code: '42501', message: 'permission denied for table wards' });

    expect(result.statusCode).toBe(500);
    expect(result.code).toBe('DATABASE_PERMISSION_DENIED');
    expect(result.message).toBe('Database role is missing required privileges');
  });
});
