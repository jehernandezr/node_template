import { DatabaseAuth } from '../../model/database-auth.enum.ts';
import { DatabaseConfigKeys } from '../database-config-keys.ts';
import { databaseConfigSchema } from '../database.config.ts';

describe('DatabaseConfigKeys', () => {
  it('lists every DB_ key of the schema for password authentication', () => {
    expect(DatabaseConfigKeys.of(DatabaseAuth.Password)).toEqual(
      Object.keys(databaseConfigSchema.shape)
        .filter((key) => key.startsWith('DB_'))
        .sort(),
    );
  });

  it('leaves out the deployed environment, which every service reads', () => {
    expect(DatabaseConfigKeys.of(DatabaseAuth.Password)).not.toContain(
      'DEPLOY_ENVIRONMENT',
    );
  });

  it('leaves out the password for IAM authentication', () => {
    const keys = DatabaseConfigKeys.of(DatabaseAuth.Iam);

    expect(keys).not.toContain('DB_PASSWORD');
    expect(keys).toEqual(
      expect.arrayContaining(['DB_AUTH', 'DB_USER', 'DB_READER_USER']),
    );
  });
});
