# EverNest Realty CRM (V1)

**EverNest Realty CRM** is a foundation-level commercial real-estate CRM web application. It features three role-based portals (Admin, Manager, and Sales Representative), a database layer powered by Node.js/Express and Prisma ORM (targeting MySQL), an Excel lead import system with validation, and an enterprise UI styled after dark navy dashboard design systems.

--- 

## 🚀 Key Features (V1 Scope)

1. **Three Role Portals**:
   - **Admin Portal (`/admin`)**: Dashboard analytics, Excel lead upload with drag-and-drop & detailed validation reporting, and comprehensive lead management table.
   - **Manager Portal (`/manager`)**: Dashboard overview and table of leads assigned to the logged-in Manager.
   - **Sales Representative Portal (`/sales`)**: Dashboard overview and table of leads assigned to the logged-in Sales Representative.
   - **Role Switcher Header Widget**: Instant toggle between Admin, Manager, and Sales Representative modes for testing.

2. **Excel Lead Import (`.xlsx` & `.xls`)**:
   - Accepts real estate lead spreadsheets via drag-and-drop or file selector.
   - Row-by-row validation for required contact information (`Name`, `Phone`, `Email`).
   - Detailed validation summary report: Total rows, imported count, failed row count, and exact line-by-line error messages.
   - Downloadable sample Excel lead template directly from the header or upload modal.

3. **Prisma ORM & MySQL Architecture**:
   - Strictly managed via Prisma schema and Prisma migrations.
   - Decoupled `User` and `Lead` models with relational assignment fields (`assignedManagerId`, `assignedSalesRepresentativeId`).

4. **Modern Dark Navy Dashboard Aesthetics**:
   - Custom Tailwind CSS styling matching commercial enterprise software aesthetics (`#0F172A` deep navy sidebar, crisp cards, status pill badges, and clean typography).

---

## 🛠 Tech Stack

### Frontend
- **Framework**: React 18 (Vite)
- **Routing**: React Router v6
- **Styling**: Tailwind CSS + Custom Design System
- **Icons**: Lucide Icons (`lucide-react`)
- **HTTP Client**: Axios

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js (REST API Architecture)
- **Database ORM**: Prisma ORM
- **Database Engine**: MySQL 8.0+
- **File Upload & Parsing**: Multer + SheetJS (`xlsx`)
- **Auth & Validation**: JWT + BcryptJS

---

## 📁 Project Structure

```text
evernest-realty-crm/
│
├── frontend/
│   ├── public/
│   │   └── sample_leads_template.xlsx
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/         # Metric cards & shared components
│   │   │   ├── layout/         # Sidebar, TopHeader, PortalLayout
│   │   │   └── leads/          # ExcelImportModal, LeadTable
│   │   ├── portals/
│   │   │   ├── admin/          # Admin Portal Dashboard & Lead Management
│   │   │   ├── manager/        # Manager Portal & Assigned Leads
│   │   │   └── sales/          # Sales Representative Portal & Assigned Leads
│   │   ├── context/            # AuthContext & Role Switching State
│   │   ├── services/           # Axios API client & Lead services
│   │   ├── utils/              # Currency/Date formatters
│   │   ├── App.jsx             # React Router routing setup
│   │   ├── main.jsx            # React root entry point
│   │   └── index.css           # Tailwind CSS directives
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── backend/
│   ├── src/
│   │   ├── controllers/        # authController, leadController, managerController, salesController
│   │   ├── routes/             # authRoutes, leadRoutes, managerRoutes, salesRoutes
│   │   ├── services/           # excelParserService, leadImportService
│   │   ├── middleware/         # authMiddleware, uploadMiddleware, errorHandler
│   │   ├── utils/              # prisma client singleton, excel generator
│   │   └── server.js           # Express app server entry point
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema & relations
│   │   └── seed.js             # Database seeder for demo users & leads
│   ├── .env.example
│   └── package.json
│
├── database/
│   └── README.md               # Detailed database schema documentation
│
├── .env.example
├── .gitignore
└── README.md
```

---

## ⚙️ Local Development Setup Guide

Follow these steps to run EverNest Realty CRM on your local machine:

### Prerequisites
- Node.js 18.0+ installed
- MySQL 8.0+ server installed and running

---

### Step 1: Backend Setup & Database Migration

1. Navigate to the `backend/` directory:
   ```bash
   cd backend
   ```

2. Install backend dependencies:
   ```bash
   npm install
   ```

3. Create the environment configuration file:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

4. Configure your MySQL connection string in `backend/.env`:
   ```env
   PORT=5000
   DATABASE_URL="mysql://USERNAME:PASSWORD@localhost:3306/evernest_crm"
   JWT_SECRET="evernest_realty_crm_secret_key_2026"
   FRONTEND_URL="http://localhost:5173"
   ```

5. Run Prisma Migrations to create tables in MySQL:
   ```bash
   npx prisma migrate dev --name init
   ```

6. Generate Prisma Client:
   ```bash
   npx prisma generate
   ```

7. Seed the database with demo users (Admin, Manager, Sales Rep) and initial sample leads:
   ```bash
   npm run prisma:seed
   ```

8. Start the backend Express server:
   ```bash
   npm run dev
   ```
   *The API server will run at `http://localhost:5000`*

---

### Step 2: Frontend Setup

1. Open a new terminal and navigate to the `frontend/` directory:
   ```bash
   cd frontend
   ```

2. Install frontend dependencies:
   ```bash
   npm install
   ```

3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *The application will launch at `http://localhost:5173`*

---

## 📊 Lead Excel Format Specification

When uploading leads in the Admin Portal, Excel spreadsheets (`.xlsx` or `.xls`) must include the following column headers:

| Column Name | Required | Description | Example |
|---|---|---|---|
| `Name` | **Yes** | Client full name | `Hamza Ali` |
| `Phone` | **Yes** (or Email) | Contact phone number | `+92 300 1234567` |
| `Email` | **Yes** (or Phone) | Contact email address | `hamza.ali@example.com` |
| `Property` | No | Interested project / property | `EverNest Heights Tower A` |
| `Budget` | No | Client budget (numbers) | `25000000` |
| `Desired Property Size` | No | Required area | `2,400 sq ft` |
| `Purpose` | No | `Investment` or `Own Use` | `Investment` |
| `Holding Period` | No | Expected holding duration | `3-5 Years` |
| `Source` | No | Channel source | `Website Inquiry` |
| `Lead Date` | No | Date captured (YYYY-MM-DD) | `2026-09-10` |

*A pre-formatted sample Excel file (`evernest_sample_leads.xlsx`) can be downloaded directly from the application top header or Excel upload modal.*

---

## 🔌 API Endpoints Summary

### Authentication & Users
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Fetch authenticated user profile
- `GET /api/auth/users` - List system users

### Admin Lead Operations
- `POST /api/leads/import` - Upload and parse Excel lead spreadsheet (Admin only)
- `GET /api/leads` - Fetch paginated leads with search, sorting, and manager/sales rep relations
- `GET /api/leads/sample-template` - Download sample Excel template

### Manager Portal
- `GET /api/manager/leads` - Fetch leads assigned to the logged-in Manager

### Sales Representative Portal
- `GET /api/sales/leads` - Fetch leads assigned to the logged-in Sales Representative

---

## 🔑 Default Demo Accounts

The database seed script creates the following accounts for easy testing:

| Role | Portal Path | Email | Password |
|---|---|---|---|
| **Admin** | `/admin` | `admin@evernest.pk` | `Password123!` |
| **Manager** | `/manager` | `manager@evernest.pk` | `Password123!` |
| **Sales Representative** | `/sales` | `sales@evernest.pk` | `Password123!` |

*You can also use the **Role Switcher Dropdown** at the top right of the navigation header to test all three portals without logging out.*

---

## 🔮 Future Modules Roadmap (V2 Scope)

The V1 architecture has been designed with modular extensions in mind. The following modules can be added in future versions without rewriting the core application:

- Round-Robin & Rule-Based Lead Assignment Workflows
- Interactive Lead Qualification & Stage Funnels
- Site Visit Scheduler & Location Check-in Tracking
- Active Offer & Price Negotiation Approvals
- Sales Commission Calculator & Performance Leaderboards
- Automated Email / WhatsApp Notifications
.
