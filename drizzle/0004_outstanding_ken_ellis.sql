ALTER TABLE "organization_settings" ALTER COLUMN "whatsapp" SET DEFAULT '+6285236774235';--> statement-breakpoint
ALTER TABLE "organization_settings" ALTER COLUMN "area_offline" SET DEFAULT 'Yogyakarta & Sekitarnya, Kec. Gantiwarno, Klaten Kota, Prambanan & Sekitarnya';--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "learning_methods" jsonb DEFAULT '["Online","Offline"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "meetings_per_week" integer DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "schedule_days" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "schedule_time" varchar(10) DEFAULT '16:00';--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "custom_fee_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "admin_fee_note" text;--> statement-breakpoint
ALTER TABLE "teacher_payrolls" ADD COLUMN "binaan_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "teacher_payrolls" ADD COLUMN "rate_per_student" integer DEFAULT 120000 NOT NULL;--> statement-breakpoint
ALTER TABLE "teacher_payrolls" ADD COLUMN "base_salary" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "teacher_payrolls" ADD COLUMN "total_salary" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "organization_settings" SET "area_offline" = 'Yogyakarta & Sekitarnya, Kec. Gantiwarno, Klaten Kota, Prambanan & Sekitarnya' WHERE "area_offline" = 'Kec. Gantiwarno, Klaten Kota, Prambanan & Sekitarnya';--> statement-breakpoint
UPDATE "organization_settings" SET "whatsapp" = '+6285236774235' WHERE "whatsapp" IS NULL OR "whatsapp" = '';