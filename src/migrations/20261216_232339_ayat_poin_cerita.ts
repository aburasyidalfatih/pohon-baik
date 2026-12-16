import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "themes_verses" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"ref" varchar NOT NULL,
  	"arabic" varchar NOT NULL,
  	"translation" varchar NOT NULL
  );
  
  CREATE TABLE "majelis_points" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "majelis_verses" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"ref" varchar NOT NULL,
  	"arabic" varchar NOT NULL,
  	"translation" varchar NOT NULL
  );
  
  ALTER TABLE "themes" ADD COLUMN "verse_source" varchar;
  ALTER TABLE "majelis" ADD COLUMN "check_note" varchar;
  ALTER TABLE "themes_verses" ADD CONSTRAINT "themes_verses_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."themes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "majelis_points" ADD CONSTRAINT "majelis_points_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."majelis"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "majelis_verses" ADD CONSTRAINT "majelis_verses_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."majelis"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "themes_verses_order_idx" ON "themes_verses" USING btree ("_order");
  CREATE INDEX "themes_verses_parent_id_idx" ON "themes_verses" USING btree ("_parent_id");
  CREATE INDEX "majelis_points_order_idx" ON "majelis_points" USING btree ("_order");
  CREATE INDEX "majelis_points_parent_id_idx" ON "majelis_points" USING btree ("_parent_id");
  CREATE INDEX "majelis_verses_order_idx" ON "majelis_verses" USING btree ("_order");
  CREATE INDEX "majelis_verses_parent_id_idx" ON "majelis_verses" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "themes_verses" CASCADE;
  DROP TABLE "majelis_points" CASCADE;
  DROP TABLE "majelis_verses" CASCADE;
  ALTER TABLE "themes" DROP COLUMN "verse_source";
  ALTER TABLE "majelis" DROP COLUMN "check_note";`)
}
