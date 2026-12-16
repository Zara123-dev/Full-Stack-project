-- AlterTable
ALTER TABLE `leads` ADD COLUMN `closingDate` DATETIME(3) NULL,
    ADD COLUMN `dealValue` DOUBLE NULL,
    ADD COLUMN `stage` ENUM('NEW_LEAD', 'SITE_VISIT', 'ACTIVE_NEGOTIATION', 'CLOSED_DEAL') NOT NULL DEFAULT 'NEW_LEAD';

-- CreateTable
CREATE TABLE `site_visits` (
    `id` VARCHAR(191) NOT NULL,
    `leadId` VARCHAR(191) NOT NULL,
    `property` VARCHAR(191) NULL,
    `scheduledDate` DATETIME(3) NOT NULL,
    `scheduledTime` VARCHAR(191) NULL,
    `status` ENUM('DUE', 'PENDING', 'COMPLETED', 'NOT_DONE') NOT NULL DEFAULT 'DUE',
    `notes` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `site_visits` ADD CONSTRAINT `site_visits_leadId_fkey` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
