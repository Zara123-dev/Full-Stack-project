-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `role` ENUM('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE') NOT NULL DEFAULT 'SALES_REPRESENTATIVE',
    `avatar` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `leads` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `property` VARCHAR(191) NULL,
    `budget` DOUBLE NULL,
    `desiredPropertySize` VARCHAR(191) NULL,
    `purpose` VARCHAR(191) NULL,
    `holdingPeriod` VARCHAR(191) NULL,
    `source` VARCHAR(191) NULL,
    `leadDate` DATETIME(3) NULL,
    `status` ENUM('NEW', 'CONTACTED', 'QUALIFIED', 'IN_PROGRESS', 'CLOSED_WON', 'CLOSED_LOST') NOT NULL DEFAULT 'NEW',
    `assignedManagerId` VARCHAR(191) NULL,
    `assignedSalesRepresentativeId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_assignedManagerId_fkey` FOREIGN KEY (`assignedManagerId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_assignedSalesRepresentativeId_fkey` FOREIGN KEY (`assignedSalesRepresentativeId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
