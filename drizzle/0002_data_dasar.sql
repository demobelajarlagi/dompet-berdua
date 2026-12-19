CREATE TYPE "public"."pos" AS ENUM('living', 'saving', 'playing');--> statement-breakpoint
CREATE TYPE "public"."tx_source" AS ENUM('manual', 'nota', 'mutasi');--> statement-breakpoint
CREATE TYPE "public"."tx_type" AS ENUM('masuk', 'keluar', 'pindah');--> statement-breakpoint
CREATE TABLE "budget_limit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"month" text NOT NULL,
	"category_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	CONSTRAINT "budget_limit_unique" UNIQUE("household_id","month","category_id"),
	CONSTRAINT "budget_limit_month_format" CHECK ("budget_limit"."month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "budget_limit_amount_nonneg" CHECK ("budget_limit"."amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"default_key" text,
	"name" text NOT NULL,
	"pos" "pos" NOT NULL,
	"sort_order" integer DEFAULT 100 NOT NULL,
	"keywords" text DEFAULT '' NOT NULL,
	"is_fixed" boolean DEFAULT false NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "category_id_household_unique" UNIQUE("id","household_id"),
	CONSTRAINT "category_household_default_key_unique" UNIQUE("household_id","default_key"),
	CONSTRAINT "category_name_not_blank" CHECK (length(btrim("category"."name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "category_rule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"keyword" text NOT NULL,
	"category_id" uuid NOT NULL,
	CONSTRAINT "category_rule_unique" UNIQUE("household_id","keyword")
);
--> statement-breakpoint
CREATE TABLE "pos_share" (
	"household_id" uuid PRIMARY KEY NOT NULL,
	"living" integer NOT NULL,
	"saving" integer NOT NULL,
	"playing" integer NOT NULL,
	CONSTRAINT "pos_share_total_100" CHECK ("pos_share"."living" >= 0 and "pos_share"."saving" >= 0 and "pos_share"."playing" >= 0 and "pos_share"."living" + "pos_share"."saving" + "pos_share"."playing" = 100)
);
--> statement-breakpoint
CREATE TABLE "transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"date" date NOT NULL,
	"type" "tx_type" NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"amount" bigint NOT NULL,
	"category_id" uuid,
	"recorded_by" uuid NOT NULL,
	"fund_source" uuid,
	"source" "tx_source" DEFAULT 'manual' NOT NULL,
	"receipt_total" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transaction_amount_positive" CHECK ("transaction"."amount" > 0),
	CONSTRAINT "transaction_keluar_needs_category" CHECK ("transaction"."type" <> 'keluar' or "transaction"."category_id" is not null)
);
--> statement-breakpoint
-- Harus ada sebelum kunci asing gabungan yang merujuknya.
ALTER TABLE "member" ADD CONSTRAINT "member_id_household_unique" UNIQUE("id","household_id");
--> statement-breakpoint
ALTER TABLE "budget_limit" ADD CONSTRAINT "budget_limit_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_limit" ADD CONSTRAINT "budget_limit_category_fk" FOREIGN KEY ("category_id","household_id") REFERENCES "public"."category"("id","household_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category" ADD CONSTRAINT "category_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_rule" ADD CONSTRAINT "category_rule_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_rule" ADD CONSTRAINT "category_rule_category_fk" FOREIGN KEY ("category_id","household_id") REFERENCES "public"."category"("id","household_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_share" ADD CONSTRAINT "pos_share_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_household_id_household_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."household"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_category_fk" FOREIGN KEY ("category_id","household_id") REFERENCES "public"."category"("id","household_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_recorded_by_fk" FOREIGN KEY ("recorded_by","household_id") REFERENCES "public"."member"("id","household_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_fund_source_fk" FOREIGN KEY ("fund_source","household_id") REFERENCES "public"."member"("id","household_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transaction_household_date_idx" ON "transaction" USING btree ("household_id","date");--> statement-breakpoint