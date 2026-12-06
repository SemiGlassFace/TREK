import { engineDdl } from '../migration-utils';
import { Migration } from '@mikro-orm/migrations';

/**
 * Fork feature: a trip can be published read-only, and a signed-in visitor can ask
 * to join it. See docs/fork-upgrade.md.
 *
 * `trip_public_visibility` holds one row per published trip (no row = private).
 * `trip_join_requests` keeps one row per trip and requester, so a rejected request
 * is re-opened by updating the row instead of adding another.
 *
 * Both tables are IF NOT EXISTS: a database the 4.3.x fork already ran has them,
 * and the data in them has to survive the move to 5.x. The timestamp sits far
 * above upstream's sequence so a future upstream migration never lands between.
 */
export class Migration20200101900100_public_trips_with_join_requests extends Migration {
  override name = 'Migration20200101900100_public_trips_with_join_requests';

  override up(): void {
    engineDdl(this, {
      sqlite: [
        `CREATE TABLE IF NOT EXISTS trip_public_visibility (
          trip_id INTEGER PRIMARY KEY REFERENCES trips(id) ON DELETE CASCADE,
          enabled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          enabled_by INTEGER REFERENCES users(id)
        )`,
        `CREATE TABLE IF NOT EXISTS trip_join_requests (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          resolved_at DATETIME,
          UNIQUE(trip_id, user_id)
        )`,
        'CREATE INDEX IF NOT EXISTS idx_trip_join_requests_trip ON trip_join_requests(trip_id)',
        'CREATE INDEX IF NOT EXISTS idx_trip_join_requests_user ON trip_join_requests(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_trip_public_visibility_enabled_by ON trip_public_visibility(enabled_by)',
      ],
      // Written by hand in the shape gen:pg-migration prints for the entities; not yet
      // checked against a Postgres server (PARITY-PG runs in CI).
      postgres: [
        'create table "trip_public_visibility" ("trip_id" bigint not null, "enabled_at" text null default to_char((CURRENT_TIMESTAMP AT TIME ZONE \'UTC\'), \'YYYY-MM-DD HH24:MI:SS\'), "enabled_by" bigint null, primary key ("trip_id"))',
        'create index "idx_trip_public_visibility_enabled_by" on "trip_public_visibility" ("enabled_by")',
        'alter table "trip_public_visibility" add constraint "trip_public_visibility_trip_id_foreign" foreign key ("trip_id") references "trips" ("id") on update cascade on delete cascade',
        'alter table "trip_public_visibility" add constraint "trip_public_visibility_enabled_by_foreign" foreign key ("enabled_by") references "users" ("id") on update cascade',
        'create table "trip_join_requests" ("id" bigserial primary key, "trip_id" bigint not null, "user_id" bigint not null, "status" text not null default \'pending\', "created_at" text null default to_char((CURRENT_TIMESTAMP AT TIME ZONE \'UTC\'), \'YYYY-MM-DD HH24:MI:SS\'), "resolved_at" text null)',
        'create index "idx_trip_join_requests_trip" on "trip_join_requests" ("trip_id")',
        'create index "idx_trip_join_requests_user" on "trip_join_requests" ("user_id")',
        'alter table "trip_join_requests" add constraint "trip_join_requests_trip_id_user_id_unique" unique ("trip_id", "user_id")',
        'alter table "trip_join_requests" add constraint "trip_join_requests_trip_id_foreign" foreign key ("trip_id") references "trips" ("id") on update cascade on delete cascade',
        'alter table "trip_join_requests" add constraint "trip_join_requests_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade on delete cascade',
      ],
    });
  }
}
