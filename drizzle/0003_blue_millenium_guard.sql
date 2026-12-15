CREATE TABLE "session_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"teacher_id" uuid NOT NULL,
	"session_date" date NOT NULL,
	"material" text NOT NULL,
	"attendance" varchar(20) DEFAULT 'Hadir' NOT NULL,
	"indicator_scores" jsonb NOT NULL,
	"average_score" integer NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teacher_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invite_code" varchar(60) NOT NULL,
	"label" varchar(160) NOT NULL,
	"gender_target" varchar(12) DEFAULT 'LAKI_LAKI' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teacher_invites_invite_code_unique" UNIQUE("invite_code")
);
--> statement-breakpoint
CREATE TABLE "teacher_payrolls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"teacher_id" uuid NOT NULL,
	"period" varchar(7) NOT NULL,
	"status" varchar(30) DEFAULT 'BELUM_DIGAJI' NOT NULL,
	"paid_date" date,
	"bonus_amount" integer DEFAULT 0 NOT NULL,
	"admin_note" text,
	"proof_file_name" varchar(200),
	"proof_data_url" text,
	"proof_uploaded_at" varchar(80),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wa_reminder_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reminder_date" date NOT NULL,
	"kind" varchar(80) NOT NULL,
	"target" varchar(160) NOT NULL,
	"summary" text NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD COLUMN "bank_code" varchar(16) DEFAULT '451' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "bank_name" varchar(100) DEFAULT 'Bank Syariah Indonesia (BSI)';--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "sender_name" varchar(160);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "proof_file_name" varchar(200);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "proof_data_url" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "proof_uploaded_at" varchar(80);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "payment_note" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "admin_note" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "ui_status" varchar(40);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "last_reminder_sent_at" varchar(30);--> statement-breakpoint
ALTER TABLE "organization_settings" ADD COLUMN "theme_id" varchar(40) DEFAULT 'emerald_gold' NOT NULL;--> statement-breakpoint
ALTER TABLE "organization_settings" ADD COLUMN "logo_config" jsonb DEFAULT '{"mode":"preset","presetId":"nun_emerald","customDataUrl":"","customName":"","showLogo":true}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "organization_settings" ADD COLUMN "area_offline" text DEFAULT 'Kec. Gantiwarno, Klaten Kota, Prambanan & Sekitarnya' NOT NULL;--> statement-breakpoint
ALTER TABLE "organization_settings" ADD COLUMN "honor_per_santri_bulan" integer DEFAULT 120000 NOT NULL;--> statement-breakpoint
ALTER TABLE "organization_settings" ADD COLUMN "reminder_day_start" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "organization_settings" ADD COLUMN "wa_groups" jsonb DEFAULT '{"santriPutra":"https://chat.whatsapp.com/NgajiConnectSantriPutra2026","santriPutri":"https://chat.whatsapp.com/NgajiConnectSantriPutri2026","pengajarPutra":"https://chat.whatsapp.com/NgajiConnectPengajarPutra2026","pengajarPutri":"https://chat.whatsapp.com/NgajiConnectPengajarPutri2026"}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "monthly_fee" integer DEFAULT 150000 NOT NULL;--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "indicators" jsonb DEFAULT '["Pengenalan Huruf & Harakat","Kelancaran Membaca Sambung","Ketepatan Panjang Pendek (Mad Dasar)"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "program_id" uuid;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "age_category" varchar(60) DEFAULT 'Anak / Pelajar' NOT NULL;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "learning_mode" varchar(20) DEFAULT 'Online' NOT NULL;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "online_platform" varchar(40) DEFAULT 'Google Meet';--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "learning_link" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "schedule_preference" varchar(160);--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "domicile" varchar(160);--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "initial_achievement" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "initial_score" integer;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "teacher_code" varchar(40);--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "gender" varchar(12) DEFAULT 'LAKI_LAKI' NOT NULL;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "domicile" varchar(160);--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "registration_source" varchar(120) DEFAULT 'Didaftarkan Admin';--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "bank_name" varchar(100);--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "bank_account_number" varchar(50);--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "bank_account_holder" varchar(160);--> statement-breakpoint
ALTER TABLE "session_evaluations" ADD CONSTRAINT "session_evaluations_student_id_student_profiles_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_evaluations" ADD CONSTRAINT "session_evaluations_teacher_id_teacher_profiles_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teacher_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_invites" ADD CONSTRAINT "teacher_invites_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_payrolls" ADD CONSTRAINT "teacher_payrolls_teacher_id_teacher_profiles_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teacher_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_reminder_logs" ADD CONSTRAINT "wa_reminder_logs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "session_eval_student_idx" ON "session_evaluations" USING btree ("student_id","session_date");--> statement-breakpoint
CREATE UNIQUE INDEX "teacher_payroll_period_unique" ON "teacher_payrolls" USING btree ("teacher_id","period");--> statement-breakpoint
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_program_id_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE no action ON UPDATE no action;