CREATE TABLE "api_specs" (
	"auth" jsonb,
	"compiler" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text,
	"hash" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operations" jsonb NOT NULL,
	"servers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source" "bytea" NOT NULL,
	"title" text NOT NULL,
	"version" text,
	"warnings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "api_specs_hash_compiler" UNIQUE("hash","compiler")
);
--> statement-breakpoint
ALTER TABLE "catalog_items" DROP CONSTRAINT "catalog_items_type";--> statement-breakpoint
ALTER TABLE "catalog_items" ADD COLUMN "spec_id" uuid;--> statement-breakpoint
ALTER TABLE "api_specs" ADD CONSTRAINT "api_specs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_items" ADD CONSTRAINT "catalog_items_spec_id_api_specs_id_fk" FOREIGN KEY ("spec_id") REFERENCES "public"."api_specs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_items" ADD CONSTRAINT "catalog_items_spec" CHECK (("catalog_items"."type" = 'http_api') = ("catalog_items"."spec_id" is not null));--> statement-breakpoint
ALTER TABLE "catalog_items" ADD CONSTRAINT "catalog_items_type" CHECK ("catalog_items"."type" in ('mcp', 'http_api'));