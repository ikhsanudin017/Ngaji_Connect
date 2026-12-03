CREATE TYPE "public"."student_application_status" AS ENUM('BARU', 'DITINJAU', 'DITERIMA', 'DITOLAK');--> statement-breakpoint
CREATE TABLE "student_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(160) NOT NULL,
	"whatsapp" varchar(16) NOT NULL,
	"email" varchar(254),
	"program_interest" varchar(100),
	"level" varchar(100),
	"availability" text,
	"notes" text,
	"status" "student_application_status" DEFAULT 'BARU' NOT NULL,
	"admin_note" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "student_applications" ADD CONSTRAINT "student_applications_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "student_application_status_idx" ON "student_applications" USING btree ("status");