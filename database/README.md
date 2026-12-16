# EverNest Realty CRM - Database Documentation

This directory documents the database design, schema architecture, and migration procedures for **EverNest Realty CRM**.

## Database Overview

- **Database Engine**: MySQL 8.0+
- **ORM**: Prisma ORM
- **Migration System**: Prisma Migrations (`npx prisma migrate dev`)

## Schema Models

### 1. `users` Table (`User` Model)
Stores system users across all three portals.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(191) | PRIMARY KEY, UUID | Unique user identifier |
| `name` | VARCHAR(191) | NOT NULL | User's full name |
| `email` | VARCHAR(191) | UNIQUE, NOT NULL | User email address |
| `password` | VARCHAR(191) | NOT NULL | Hashed password |
| `role` | ENUM | ADMIN, MANAGER, SALES_REPRESENTATIVE | User access role |
| `avatar` | VARCHAR(191) | NULLABLE | User avatar image URL |
| `phone` | VARCHAR(191) | NULLABLE | Contact number |
| `createdAt` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Account creation date |
| `updatedAt` | DATETIME | UPDATED AT | Last modification timestamp |

### 2. `leads` Table (`Lead` Model)
Stores real estate leads imported via Excel or manual entry.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | VARCHAR(191) | PRIMARY KEY, UUID | Unique lead identifier |
| `name` | VARCHAR(191) | NOT NULL | Prospect full name |
| `phone` | VARCHAR(191) | NULLABLE | Contact phone number |
| `email` | VARCHAR(191) | NULLABLE | Contact email address |
| `property` | VARCHAR(191) | NULLABLE | Interested property title / project |
| `budget` | DOUBLE | NULLABLE | Client budget |
| `desiredPropertySize` | VARCHAR(191) | NULLABLE | e.g. "2,500 sq ft", "4 Bed Villa" |
| `purpose` | VARCHAR(191) | NULLABLE | e.g. "Investment", "Own Use" |
| `holdingPeriod` | VARCHAR(191) | NULLABLE | e.g. "3-5 Years", "Short Term" |
| `source` | VARCHAR(191) | NULLABLE | e.g. "Facebook Ads", "Walk-in" |
| `leadDate` | DATETIME | NULLABLE | Date when lead was captured |
| `status` | ENUM | NEW, CONTACTED, QUALIFIED, IN_PROGRESS, CLOSED_WON, CLOSED_LOST | Current lead stage |
| `assignedManagerId` | VARCHAR(191) | FOREIGN KEY -> `users.id` | Manager assigned to lead |
| `assignedSalesRepresentativeId` | VARCHAR(191) | FOREIGN KEY -> `users.id` | Sales Rep assigned to lead |
| `createdAt` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Creation date |
| `updatedAt` | DATETIME | UPDATED AT | Modification date |

## Running Database Migrations

Ensure your MySQL server is running and your `DATABASE_URL` in `backend/.env` is configured correctly.

```bash
cd backend

# Run Prisma migration to apply schema to MySQL
npx prisma migrate dev --name init

# Generate Prisma Client
npx prisma generate

# Seed initial admin, manager, sales representative users and sample leads
npx prisma db seed
```
