import { engineDdl } from '../migration-utils';
import { Migration } from '@mikro-orm/migrations';

/**
 * Fork feature: a trip can carry one link to a photo album kept elsewhere
 * (`trips.album_url`, an http(s) URL the owner pastes in the Edit trip panel). The
 * dashboard shows a photos icon on the trip's card, only when the link is set.
 *
 * Nullable, no default: every existing trip has no album. The value is validated as an
 * http(s) URL by the shared request schema, never trusted from the column.
 */
export class Migration20200101900300_a_trip_can_link_its_photo_album extends Migration {
  override name = 'Migration20200101900300_a_trip_can_link_its_photo_album';

  override up(): void {
    engineDdl(this, {
      sqlite: ['ALTER TABLE trips ADD COLUMN album_url TEXT'],
      postgres: ['alter table "trips" add column "album_url" text null'],
    });
  }
}
