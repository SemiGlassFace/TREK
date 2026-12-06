import { engineDdl } from '../migration-utils';
import { Migration } from '@mikro-orm/migrations';

/**
 * Fork feature: a published trip can be open to visitors who are not signed in.
 *
 * `trip_public_visibility.anonymous` is 1 for such a trip; the rows that already exist
 * (published for signed-in users only) get 0, so nothing becomes visible to strangers
 * by upgrading. No row still means private.
 */
export class Migration20200101900400_a_public_trip_can_be_open_to_anonymous_visitors extends Migration {
  override name = 'Migration20200101900400_a_public_trip_can_be_open_to_anonymous_visitors';

  override up(): void {
    engineDdl(this, {
      sqlite: ['ALTER TABLE trip_public_visibility ADD COLUMN anonymous INTEGER NOT NULL DEFAULT 0'],
      // Written by hand in the shape gen:pg-migration prints; not checked against a
      // Postgres server here (PARITY-PG runs in CI).
      postgres: ['alter table "trip_public_visibility" add column "anonymous" bigint not null default 0'],
    });
  }
}
