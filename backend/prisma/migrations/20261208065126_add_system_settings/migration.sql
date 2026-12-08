-- AlterTable
ALTER TABLE "User" ADD COLUMN     "tokenVersion" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "SystemSetting" (
    "id" SERIAL NOT NULL,
    "settingKey" VARCHAR(30) NOT NULL DEFAULT 'DEFAULT',
    "companyName" VARCHAR(150) NOT NULL DEFAULT 'Lead & Project Management System',
    "companyEmail" VARCHAR(255),
    "companyPhone" VARCHAR(30),
    "companyAddress" VARCHAR(500),
    "companyLogoKey" VARCHAR(500),
    "currencyCode" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "currencySymbol" VARCHAR(10) NOT NULL DEFAULT '₹',
    "currencyLocale" VARCHAR(20) NOT NULL DEFAULT 'en-IN',
    "dateFormat" VARCHAR(30) NOT NULL DEFAULT 'MMM DD, YYYY',
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "reminderWindowDays" INTEGER NOT NULL DEFAULT 3,
    "schedulerIntervalMinutes" INTEGER NOT NULL DEFAULT 15,
    "enableLeadUpcomingReminders" BOOLEAN NOT NULL DEFAULT true,
    "enableLeadOverdueReminders" BOOLEAN NOT NULL DEFAULT true,
    "enableProjectDeadlineReminders" BOOLEAN NOT NULL DEFAULT true,
    "enableTaskUpcomingReminders" BOOLEAN NOT NULL DEFAULT true,
    "enableTaskOverdueReminders" BOOLEAN NOT NULL DEFAULT true,
    "appTitle" VARCHAR(80) NOT NULL DEFAULT 'LPMS Admin',
    "defaultPageSize" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_settingKey_key" ON "SystemSetting"("settingKey");
