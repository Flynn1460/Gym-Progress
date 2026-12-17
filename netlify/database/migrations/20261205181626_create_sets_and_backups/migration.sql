CREATE TABLE "backups" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rows" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sets" (
	"id" serial PRIMARY KEY,
	"date" date NOT NULL,
	"day_type" text,
	"exercise_number" integer,
	"exercise" text NOT NULL,
	"weight" double precision DEFAULT 0 NOT NULL,
	"reps" jsonb NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX "sets_date_position_idx" ON "sets" ("date","position");