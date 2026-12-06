import { engineDdl, tableExists } from '../migration-utils';
import { Migration } from '@mikro-orm/migrations';

/**
 * Fork feature (see docs/fork-upgrade.md): two tables an install of the fork's older
 * builds never got.
 *
 * The fork appended its own two steps to upstream's positional migration list, so its
 * numbering ran ahead of upstream's: upstream step 177 (`vacay_shares`, the read-only
 * vacay calendar sharing) and step 83 (`budget_category_order`) fell on numbers the fork
 * had already counted as done, and `fork-legacy-fixup.ts` / `legacy-baseline.ts` then
 * recorded them as executed without running them. The boot named the gap ("The database
 * lacks 2 table(s)") and the features that use them failed.
 *
 * Each table is created only when it is missing, with the statement of the step that
 * should have made it. Postgres never ran the positional runner, its baseline already holds
 * both, so nothing is created there. The categories of existing budget items are seeded
 * in alphabetical order per trip, the order they were shown in before the table existed
 * (the same seed as upstream's step 83).
 */
export class Migration20200101900200_tables_a_fork_install_never_got extends Migration {
  override name = 'Migration20200101900200_tables_a_fork_install_never_got';

  override async up(): Promise<void> {
    if (!(await tableExists(this, 'vacay_shares'))) {
      engineDdl(this, {
        sqlite: [
          `CREATE TABLE vacay_shares (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            hidden INTEGER NOT NULL DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (owner_id, user_id)
          )`,
          'CREATE INDEX idx_vacay_shares_user ON vacay_shares (user_id)',
        ],
        // Never reached: Postgres holds the table from its baseline. Written by hand to satisfy lint:dialect.
        postgres: [
          'create table "vacay_shares" ("id" bigserial primary key, "owner_id" bigint not null, "user_id" bigint not null, "hidden" bigint not null default 0, "created_at" text null default to_char((CURRENT_TIMESTAMP AT TIME ZONE \'UTC\'), \'YYYY-MM-DD HH24:MI:SS\'))',
          'create index "idx_vacay_shares_user" on "vacay_shares" ("user_id")',
          'alter table "vacay_shares" add constraint "vacay_shares_owner_id_user_id_unique" unique ("owner_id", "user_id")',
          'alter table "vacay_shares" add constraint "vacay_shares_owner_id_foreign" foreign key ("owner_id") references "users" ("id") on update cascade on delete cascade',
          'alter table "vacay_shares" add constraint "vacay_shares_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade on delete cascade',
        ],
      });
    }

    if (!(await tableExists(this, 'budget_category_order'))) {
      engineDdl(this, {
        sqlite: [
          `CREATE TABLE budget_category_order (
            trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
            category TEXT NOT NULL,
            sort_order INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (trip_id, category)
          )`,
        ],
        // Never reached: Postgres holds the table from its baseline. Written by hand to satisfy lint:dialect.
        postgres: [
          'create table "budget_category_order" ("trip_id" bigint not null, "category" text not null, "sort_order" bigint not null default 0, primary key ("trip_id", "category"))',
          'alter table "budget_category_order" add constraint "budget_category_order_trip_id_foreign" foreign key ("trip_id") references "trips" ("id") on update cascade on delete cascade',
        ],
      });
      this.addSql(`
        INSERT INTO budget_category_order (trip_id, category, sort_order)
        SELECT trip_id, category, ROW_NUMBER() OVER (PARTITION BY trip_id ORDER BY category) - 1
        FROM (SELECT DISTINCT trip_id, category FROM budget_items)
        WHERE true
        ON CONFLICT DO NOTHING
      `);
    }
  }
}
