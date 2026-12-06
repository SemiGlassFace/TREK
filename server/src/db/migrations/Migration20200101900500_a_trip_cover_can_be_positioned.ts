import { engineDdl } from '../migration-utils';
import { Migration } from '@mikro-orm/migrations';

/**
 * Fork feature: which part of the cover photo stays in view when a card or the hero crops it
 * (`trips.cover_position`, a CSS `object-position` such as `50% 30%` the owner sets by dragging
 * the picture in the Edit trip panel).
 *
 * Nullable, no default: a trip without a value is centred, as every cover was before. The value
 * is validated by the shared request schema (two percentages, 0 to 100), never trusted from the column.
 */
export class Migration20200101900500_a_trip_cover_can_be_positioned extends Migration {
  override name = 'Migration20200101900500_a_trip_cover_can_be_positioned';

  override up(): void {
    engineDdl(this, {
      sqlite: ['ALTER TABLE trips ADD COLUMN cover_position TEXT'],
      postgres: ['alter table "trips" add column "cover_position" text null'],
    });
  }
}
