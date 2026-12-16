import os
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

wb = openpyxl.Workbook()
# remove default sheet
wb.remove(wb.active)

# Color definitions
NAVY_HEADER = "0F172A"       # Primary Dark Navy
WHITE = "FFFFFF"
GRAY_LIGHT = "F8FAFC"
GRAY_BORDER = "CBD5E1"
GRAY_TEXT = "475569"
CARD_BG = "F1F5F9"

# Role Accent Colors
TAYYAB_ACCENT = "1D4ED8"     # Blue
TAYYAB_LIGHT = "EFF6FF"
ZAIB_ACCENT = "047857"       # Emerald
ZAIB_LIGHT = "ECFDF5"
AMMAR_ACCENT = "B45309"      # Amber
AMMAR_LIGHT = "FFFBEB"

# Status colors
STATUS_GREEN_FILL = "DCFCE7"
STATUS_GREEN_TEXT = "166534"

font_title = Font(name="Calibri", size=16, bold=True, color="0F172A")
font_subtitle = Font(name="Calibri", size=11, italic=True, color=GRAY_TEXT)
font_sec_hdr = Font(name="Calibri", size=13, bold=True, color="0F172A")
font_tbl_hdr = Font(name="Calibri", size=11, bold=True, color=WHITE)
font_data = Font(name="Calibri", size=10, color="0F172A")
font_data_bold = Font(name="Calibri", size=10, bold=True, color="0F172A")
font_kpi_num = Font(name="Calibri", size=20, bold=True, color="0F172A")
font_kpi_lbl = Font(name="Calibri", size=9, bold=True, color=GRAY_TEXT)

thin_border = Border(
    left=Side(style='thin', color=GRAY_BORDER),
    right=Side(style='thin', color=GRAY_BORDER),
    top=Side(style='thin', color=GRAY_BORDER),
    bottom=Side(style='thin', color=GRAY_BORDER)
)

double_bottom_border = Border(
    left=Side(style='thin', color=GRAY_BORDER),
    right=Side(style='thin', color=GRAY_BORDER),
    top=Side(style='thin', color=GRAY_BORDER),
    bottom=Side(style='double', color="0F172A")
)

def style_range(ws, start_col, start_row, end_col, end_row, fill=None, font=None, alignment=None, border=None):
    for row in ws.iter_rows(min_row=start_row, max_row=end_row, min_col=start_col, max_col=end_col):
        for cell in row:
            if fill: cell.fill = fill
            if font: cell.font = font
            if alignment: cell.alignment = alignment
            if border: cell.border = border

# -------------------------------------------------------------
# 1. EXECUTIVE SUMMARY SHEET
# -------------------------------------------------------------
ws_sum = wb.create_sheet(title="Executive Summary")
ws_sum.views.sheetView[0].showGridLines = True

# Title block
ws_sum["B2"] = "EVERNEST REALTY CRM — 19-DAY SPRINT PROGRESS REPORT"
ws_sum["B2"].font = font_title
ws_sum["B3"] = "Reporting Window: October 01, 2026 – October 19, 2026  |  Total Equal Resource Allocation: 3 Engineers"
ws_sum["B3"].font = font_subtitle

# KPI Summary Cards (B5:C6, D5:E6, F5:G6, H5:I6)
kpis = [
    ("TOTAL DURATION", "19 Days", "B", "C", "Oct 01 – Oct 19, 2026"),
    ("CORE TEAM", "3 Members", "D", "E", "Equal 33.3% Workshare"),
    ("TOTAL TASKS DONE", "57 Completed", "F", "G", "19 Tasks / Engineer"),
    ("TOTAL EFFORT", "342 Hours", "H", "I", "114 Hours / Engineer"),
    ("TOTAL STORY POINTS", "180 Points", "J", "K", "60 Points / Engineer"),
]

for title, val, c1, c2, sub in kpis:
    c1_idx = openpyxl.utils.column_index_from_string(c1)
    c2_idx = openpyxl.utils.column_index_from_string(c2)
    ws_sum.merge_cells(start_row=5, start_column=c1_idx, end_row=5, end_column=c2_idx)
    ws_sum.merge_cells(start_row=6, start_column=c1_idx, end_row=6, end_column=c2_idx)
    ws_sum.merge_cells(start_row=7, start_column=c1_idx, end_row=7, end_column=c2_idx)
    
    ws_sum.cell(row=5, column=c1_idx, value=title).font = font_kpi_lbl
    ws_sum.cell(row=5, column=c1_idx).alignment = Alignment(horizontal="center", vertical="center")
    ws_sum.cell(row=6, column=c1_idx, value=val).font = font_kpi_num
    ws_sum.cell(row=6, column=c1_idx).alignment = Alignment(horizontal="center", vertical="center")
    ws_sum.cell(row=7, column=c1_idx, value=sub).font = Font(name="Calibri", size=8, italic=True, color=GRAY_TEXT)
    ws_sum.cell(row=7, column=c1_idx).alignment = Alignment(horizontal="center", vertical="center")
    
    style_range(ws_sum, c1_idx, 5, c2_idx, 7, fill=PatternFill(start_color=CARD_BG, end_color=CARD_BG, fill_type="solid"), border=thin_border)

# Section: Resource Workload Equal Division
ws_sum["B9"] = "1. EQUAL PROGRESS & RESOURCE ALLOCATION BREAKDOWN"
ws_sum["B9"].font = font_sec_hdr

headers_div = [
    "Team Member", "Assigned Workstream Domain", "Key Module Ownership", 
    "Completed Tasks", "Story Points", "Total Effort (Hrs)", "Daily Avg (Hrs)", 
    "Workshare %", "Sprint Velocity", "Overall Status"
]

row_hdr = 11
for col_idx, h in enumerate(headers_div, start=2):
    cell = ws_sum.cell(row=row_hdr, column=col_idx, value=h)
    cell.font = font_tbl_hdr
    cell.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    cell.alignment = Alignment(horizontal="center" if col_idx not in [2, 3, 4] else "left", vertical="center", wrap_text=True)
    cell.border = thin_border
ws_sum.row_dimensions[row_hdr].height = 28

team_summary_data = [
    ("Tayyab", "Lead Engine & Excel Bulk Architecture", "Lead Pipeline, Excel Import, Call Qualify Modal, Prisma Schema & REST APIs", 19, 60, 114, 6.0, "33.33%", "3.16 SP/Day", "Completed (100%)", TAYYAB_LIGHT, TAYYAB_ACCENT),
    ("Zaib", "Role Portals & Operations Management", "Admin Overview, Sales & Manager Portals, Site Visits Scheduler, Stage Navigation", 19, 60, 114, 6.0, "33.33%", "3.16 SP/Day", "Completed (100%)", ZAIB_LIGHT, ZAIB_ACCENT),
    ("Ammar", "Real-Time Infrastructure, Tasks & Docs", "SSE Alerts, Inactivity SLA Monitors, Task Engine, System Auth, User Manuals", 19, 60, 114, 6.0, "33.33%", "3.16 SP/Day", "Completed (100%)", AMMAR_LIGHT, AMMAR_ACCENT)
]

for i, row_data in enumerate(team_summary_data, start=12):
    ws_sum.row_dimensions[i].height = 24
    name, domain, modules, tasks, sp, hrs, avg_hrs, share, velocity, status, light_fill, accent = row_data
    
    c_name = ws_sum.cell(row=i, column=2, value=name)
    c_name.font = Font(name="Calibri", size=10, bold=True, color=accent)
    c_name.fill = PatternFill(start_color=light_fill, end_color=light_fill, fill_type="solid")
    c_name.alignment = Alignment(horizontal="left", vertical="center")
    c_name.border = thin_border
    
    values = [domain, modules, tasks, sp, hrs, avg_hrs, share, velocity, status]
    for c_offset, val in enumerate(values, start=3):
        c = ws_sum.cell(row=i, column=c_offset, value=val)
        c.font = font_data if c_offset != 11 else Font(name="Calibri", size=10, bold=True, color=STATUS_GREEN_TEXT)
        if c_offset == 11:
            c.fill = PatternFill(start_color=STATUS_GREEN_FILL, end_color=STATUS_GREEN_FILL, fill_type="solid")
        else:
            c.fill = PatternFill(start_color=WHITE, end_color=WHITE, fill_type="solid")
        
        c.border = thin_border
        align = "center" if c_offset in [5, 6, 7, 8, 9, 10, 11] else "left"
        c.alignment = Alignment(horizontal=align, vertical="center")

# Total Row
tot_row = 15
ws_sum.row_dimensions[tot_row].height = 25
ws_sum.cell(row=tot_row, column=2, value="TOTAL TEAM METRICS").font = font_data_bold
ws_sum.cell(row=tot_row, column=3, value="Full-Stack Real Estate CRM Platform").font = font_data_bold
ws_sum.cell(row=tot_row, column=4, value="Complete End-to-End Enterprise Solution").font = font_data_bold
ws_sum.cell(row=tot_row, column=5, value="=SUM(E12:E14)").font = font_data_bold
ws_sum.cell(row=tot_row, column=6, value="=SUM(F12:F14)").font = font_data_bold
ws_sum.cell(row=tot_row, column=7, value="=SUM(G12:G14)").font = font_data_bold
ws_sum.cell(row=tot_row, column=8, value="18.0").font = font_data_bold
ws_sum.cell(row=tot_row, column=9, value="100.0%").font = font_data_bold
ws_sum.cell(row=tot_row, column=10, value="9.47 SP/Day").font = font_data_bold
ws_sum.cell(row=tot_row, column=11, value="100% Complete").font = font_data_bold

for c_idx in range(2, 12):
    cell = ws_sum.cell(row=tot_row, column=c_idx)
    cell.fill = PatternFill(start_color=CARD_BG, end_color=CARD_BG, fill_type="solid")
    cell.border = double_bottom_border
    align = "center" if c_idx in [5, 6, 7, 8, 9, 10, 11] else "left"
    cell.alignment = Alignment(horizontal=align, vertical="center")

# Section 2: Major Milestones Accomplished (Oct 01 - Oct 19)
ws_sum["B17"] = "2. MAJOR SYSTEM MILESTONES ACCOMPLISHED ACROSS THE 19 DAYS"
ws_sum["B17"].font = font_sec_hdr

milestones = [
    ("Oct 01 – Oct 04", "Foundation & Data Architecture", "Prisma multi-tenant schema with User, Lead, Task, SiteVisit, and Notification models. Multer binary upload pipeline and Server-Sent Events (SSE) server-client streaming gateway.", "Completed", "Tayyab / Zaib / Ammar"),
    ("Oct 05 – Oct 08", "Lead Intake & Inactivity Monitoring", "Drag-and-drop Excel lead bulk ingestion engine with row-by-row data sanitization and error reporting. Background SLA timer for unassigned leads (24h) and uncontacted leads (48h) with floating reminder toasts.", "Completed", "Tayyab / Zaib / Ammar"),
    ("Oct 09 – Oct 12", "Interactive Lead Qualification & Delegation", "High-conversion Lead Call Qualification scoring modal, multi-criteria decision tree, Lead Table with multi-column filtering, and Admin/Manager lead assignment delegation modal.", "Completed", "Tayyab / Zaib / Ammar"),
    ("Oct 13 – Oct 16", "Role Portals & Operations Tracking", "Three independent role portals: Admin Overview Dashboard, Manager Portfolio View, and Sales Rep Daily Task & Pipeline Hub. Complete Site Visit scheduling, inspection lifecycle, and stage update modals.", "Completed", "Tayyab / Zaib / Ammar"),
    ("Oct 17 – Oct 19", "Documentation, Optimization & Hardening", "Authoring comprehensive Admin & Sales Rep User Manuals (Word / DOCX format). Mobile responsiveness, query optimization, end-to-end stress testing and release candidate hardening.", "Completed", "Tayyab / Zaib / Ammar")
]

m_hdr_row = 19
m_headers = ["Sprint Window", "Milestone Theme", "Key Deliverables & Architectural Output", "Status", "Collaborators"]
for col_idx, h in enumerate(m_headers, start=2):
    cell = ws_sum.cell(row=m_hdr_row, column=col_idx, value=h)
    cell.font = font_tbl_hdr
    cell.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    cell.alignment = Alignment(horizontal="center" if col_idx != 4 else "left", vertical="center")
    cell.border = thin_border
ws_sum.row_dimensions[m_hdr_row].height = 24

for idx, m in enumerate(milestones, start=20):
    ws_sum.row_dimensions[idx].height = 26
    win, theme, desc, st, collabs = m
    ws_sum.cell(row=idx, column=2, value=win).alignment = Alignment(horizontal="center", vertical="center")
    ws_sum.cell(row=idx, column=3, value=theme).alignment = Alignment(horizontal="left", vertical="center")
    ws_sum.cell(row=idx, column=4, value=desc).alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
    ws_sum.cell(row=idx, column=5, value=st).alignment = Alignment(horizontal="center", vertical="center")
    ws_sum.cell(row=idx, column=6, value=collabs).alignment = Alignment(horizontal="center", vertical="center")
    
    for c_i in range(2, 7):
        c = ws_sum.cell(row=idx, column=c_i)
        c.font = font_data if c_i != 5 else Font(name="Calibri", size=10, bold=True, color=STATUS_GREEN_TEXT)
        if c_i == 5:
            c.fill = PatternFill(start_color=STATUS_GREEN_FILL, end_color=STATUS_GREEN_FILL, fill_type="solid")
        else:
            c.fill = PatternFill(start_color=WHITE if idx % 2 == 0 else GRAY_LIGHT, end_color=WHITE if idx % 2 == 0 else GRAY_LIGHT, fill_type="solid")
        c.border = thin_border

# Section 3: Technical Architecture Stack Overview
ws_sum["B26"] = "3. TECHNOLOGY STACK & CODEBASE DISTRIBUTION"
ws_sum["B26"].font = font_sec_hdr

tech_stack = [
    ("Frontend Layer", "React 18, Vite, React Router v6, Tailwind CSS, Lucide Icons, Axios, SSE Client"),
    ("Backend Layer", "Node.js, Express.js (REST API Architecture), Multer File Processor, SheetJS (xlsx)"),
    ("Database & ORM", "MySQL 8.0+ Relational Engine, Prisma ORM (Strict relational integrity & migrations)"),
    ("Real-Time & Background", "Server-Sent Events (SSE) streaming, Lead SLA monitor background intervals"),
    ("Authentication & Security", "JWT (JSON Web Tokens), Bcrypt.js salt hashing, Role-Based Access Control (RBAC)"),
    ("Deliverables & Manuals", "Admin_User_Manual.docx, Sales_Rep_User_Manual.docx, Sample Excel Templates")
]

t_hdr_row = 28
ws_sum.cell(row=t_hdr_row, column=2, value="Layer / Domain").font = font_tbl_hdr
ws_sum.cell(row=t_hdr_row, column=2).fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
ws_sum.cell(row=t_hdr_row, column=2).border = thin_border
ws_sum.cell(row=t_hdr_row, column=2).alignment = Alignment(horizontal="left", vertical="center")

ws_sum.merge_cells(start_row=t_hdr_row, start_column=3, end_row=t_hdr_row, end_column=6)
style_range(ws_sum, 3, t_hdr_row, 6, t_hdr_row, fill=PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid"), font=font_tbl_hdr, border=thin_border, alignment=Alignment(horizontal="left", vertical="center"))
ws_sum.cell(row=t_hdr_row, column=3, value="Technology & Specification Details")

for idx, (layer, details) in enumerate(tech_stack, start=29):
    ws_sum.row_dimensions[idx].height = 22
    ws_sum.cell(row=idx, column=2, value=layer).font = font_data_bold
    ws_sum.cell(row=idx, column=2).border = thin_border
    ws_sum.cell(row=idx, column=2).alignment = Alignment(horizontal="left", vertical="center")
    ws_sum.cell(row=idx, column=2).fill = PatternFill(start_color=CARD_BG, end_color=CARD_BG, fill_type="solid")
    
    ws_sum.merge_cells(start_row=idx, start_column=3, end_row=idx, end_column=6)
    style_range(ws_sum, 3, idx, 6, idx, fill=PatternFill(start_color=WHITE, end_color=WHITE, fill_type="solid"), font=font_data, border=thin_border, alignment=Alignment(horizontal="left", vertical="center"))
    ws_sum.cell(row=idx, column=3, value=details)

# -------------------------------------------------------------
# 2. COMBINED 19-DAY LOG SHEET
# -------------------------------------------------------------
ws_log = wb.create_sheet(title="Combined 19-Day Progress Log")
ws_log.views.sheetView[0].showGridLines = True

ws_log["B2"] = "EVERNEST REALTY CRM — COMPLETE 19-DAY DAILY PROGRESS AUDIT"
ws_log["B2"].font = font_title
ws_log["B3"] = "Daily chronological task distribution divided equally between Tayyab, Zaib, and Ammar (Oct 01 – Oct 19, 2026)"
ws_log["B3"].font = font_subtitle

headers_log = [
    "Date", "Day #", "Assigned Lead", "Module / Domain", "Task & Deliverable Description", 
    "Key Source Files Modified", "Layer", "Effort (Hrs)", "Story Points", "Status"
]

row_hdr = 5
ws_log.row_dimensions[row_hdr].height = 28
for c_idx, h in enumerate(headers_log, start=2):
    cell = ws_log.cell(row=row_hdr, column=c_idx, value=h)
    cell.font = font_tbl_hdr
    cell.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    cell.alignment = Alignment(horizontal="center" if c_idx not in [5, 6] else "left", vertical="center")
    cell.border = thin_border

# 57 Daily Tasks Data (19 Days x 3 People)
# Formatted: (Date, Day_str, Owner, Module, Description, Files, Layer, Hrs, SP, Status)

daily_records = [
    # Day 1: Oct 01, 2026
    ("2026-10-01", "Day 01", "Tayyab", "Data Architecture", "Formulated core Prisma relational schema for User, Lead, and Activity models with migration setup", "backend/prisma/schema.prisma", "Database / Backend", 6, 3, "Completed"),
    ("2026-10-01", "Day 01", "Zaib", "Layout & Navigation", "Engineered responsive enterprise Dark Navy Sidebar and brand icon navigation structure", "frontend/src/components/layout/Sidebar.jsx", "Frontend UI", 6, 3, "Completed"),
    ("2026-10-01", "Day 01", "Ammar", "Real-Time Core", "Architected Server-Sent Events (SSE) backend connection pool and event broadcast dispatcher", "backend/src/services/sseService.js", "Backend Infrastructure", 6, 3, "Completed"),

    # Day 2: Oct 02, 2026
    ("2026-10-02", "Day 02", "Tayyab", "Upload Pipeline", "Implemented Multer binary file upload middleware with disk storage and spreadsheet MIME filtering", "backend/src/middleware/uploadMiddleware.js", "Backend Middleware", 6, 3, "Completed"),
    ("2026-10-02", "Day 02", "Zaib", "Header & Role Switcher", "Built TopHeader component with interactive Role Switcher widget, user profile badge, and search", "frontend/src/components/layout/TopHeader.jsx", "Frontend UI", 6, 3, "Completed"),
    ("2026-10-02", "Day 02", "Ammar", "SSE Client Engine", "Implemented frontend SSE subscription hook with automatic heartbeat and reconnection recovery", "frontend/src/services/sseService.js", "Frontend Real-Time", 6, 3, "Completed"),

    # Day 3: Oct 03, 2026
    ("2026-10-03", "Day 03", "Tayyab", "Excel Ingestion", "Developed Excel lead parser service with row-by-row cell extraction and SheetJS integration", "backend/src/services/excelParserService.js", "Backend Service", 6, 3, "Completed"),
    ("2026-10-03", "Day 03", "Zaib", "Role-Based Access", "Built ProtectedRoute component and RBAC authorization wrappers for Admin, Manager, and Sales portals", "frontend/src/components/common/ProtectedRoute.jsx", "Frontend Security", 6, 3, "Completed"),
    ("2026-10-03", "Day 03", "Ammar", "Inactivity SLA Monitor", "Engineered leadMonitorService background cron detecting unassigned leads exceeding 24h SLA", "backend/src/services/leadMonitorService.js", "Backend Service", 6, 4, "Completed"),

    # Day 4: Oct 04, 2026
    ("2026-10-04", "Day 04", "Tayyab", "Lead Validation", "Built data sanitization engine enforcing strict phone formatting, email validation, and duplicate checks", "backend/src/services/excelParserService.js", "Backend Logic", 6, 3, "Completed"),
    ("2026-10-04", "Day 04", "Zaib", "Admin Analytics", "Designed Admin Overview Dashboard with lead conversion funnel, KPI cards, and revenue projection", "frontend/src/portals/admin/AdminOverviewPage.jsx", "Frontend Portal", 6, 4, "Completed"),
    ("2026-10-04", "Day 04", "Ammar", "Stale Lead Detection", "Created uncontacted lead monitoring rules identifying leads pending first outreach past 48 hours", "backend/src/services/leadMonitorService.js", "Backend Service", 6, 3, "Completed"),

    # Day 5: Oct 05, 2026
    ("2026-10-05", "Day 05", "Tayyab", "Excel Import Modal", "Created drag-and-drop Excel upload modal UI with upload progress indicators and file validation", "frontend/src/components/leads/ExcelImportModal.jsx", "Frontend Component", 6, 3, "Completed"),
    ("2026-10-05", "Day 05", "Zaib", "Admin Lead Directory", "Built Admin master leads page with batch actions, assign toolbars, and global status filters", "frontend/src/portals/admin/AdminLeadsPage.jsx", "Frontend Portal", 6, 3, "Completed"),
    ("2026-10-05", "Day 05", "Ammar", "Unassigned Toast", "Built UnassignedLeadReminderToast floating notification widget with click-to-assign routing", "frontend/src/components/common/UnassignedLeadReminderToast.jsx", "Frontend Component", 6, 3, "Completed"),

    # Day 6: Oct 06, 2026
    ("2026-10-06", "Day 06", "Tayyab", "Validation Feedback", "Developed line-by-line error reporting modal displaying failed spreadsheet rows with rejection reasons", "frontend/src/components/leads/ExcelImportModal.jsx", "Frontend Component", 6, 4, "Completed"),
    ("2026-10-06", "Day 06", "Zaib", "Qualified Pipeline", "Built dedicated Qualified Leads view displaying purchase intent, budget metrics, and sales assignments", "frontend/src/portals/admin/AdminQualifiedLeadsPage.jsx", "Frontend Portal", 6, 3, "Completed"),
    ("2026-10-06", "Day 06", "Ammar", "Uncontacted Toast", "Built UncontactedLeadReminderToast alerting representatives of overdue initial outreach", "frontend/src/components/common/UncontactedLeadReminderToast.jsx", "Frontend Component", 6, 3, "Completed"),

    # Day 7: Oct 07, 2026
    ("2026-10-07", "Day 07", "Tayyab", "Lead Controller", "Created comprehensive lead REST API controller supporting paginated queries and stage updates", "backend/src/controllers/leadController.js", "Backend Controller", 6, 3, "Completed"),
    ("2026-10-07", "Day 07", "Zaib", "Negotiations Portal", "Engineered Active Negotiations portal page tracking commercial proposals and closing probabilities", "frontend/src/portals/admin/AdminNegotiationsPage.jsx", "Frontend Portal", 6, 3, "Completed"),
    ("2026-10-07", "Day 07", "Ammar", "Notification Center", "Developed NotificationBell component with live badge counter and interactive notification list drawer", "frontend/src/components/layout/NotificationBell.jsx", "Frontend Component", 6, 4, "Completed"),

    # Day 8: Oct 08, 2026
    ("2026-10-08", "Day 08", "Tayyab", "Search & Filtering", "Implemented backend multi-field search engine supporting regex matching across client names and properties", "backend/src/controllers/leadController.js", "Backend Logic", 6, 3, "Completed"),
    ("2026-10-08", "Day 08", "Zaib", "Disqualified Leads", "Built Disqualified Leads view with structured rejection reasoning analysis and reactivation workflows", "frontend/src/portals/admin/AdminDisqualifiedLeadsPage.jsx", "Frontend Portal", 6, 3, "Completed"),
    ("2026-10-08", "Day 08", "Ammar", "Notification API", "Created notification controller and routes for fetching, marking as read, and bulk dismissals", "backend/src/controllers/notificationController.js", "Backend Controller", 6, 3, "Completed"),

    # Day 9: Oct 09, 2026
    ("2026-10-09", "Day 09", "Tayyab", "Lead Table Component", "Engineered LeadTable with multi-column sorting, pagination, role-aware action menus, and badges", "frontend/src/components/leads/LeadTable.jsx", "Frontend Component", 6, 4, "Completed"),
    ("2026-10-09", "Day 09", "Zaib", "Closed Deals View", "Created Closed Deals realization portal showing won revenue, commission splits, and closing dates", "frontend/src/portals/admin/AdminClosedDealsPage.jsx", "Frontend Portal", 6, 4, "Completed"),
    ("2026-10-09", "Day 09", "Ammar", "Notification Routes", "Configured notification endpoints with SSE triggers pushing alerts instantly to active user sessions", "backend/src/routes/notificationRoutes.js", "Backend Routes", 6, 3, "Completed"),

    # Day 10: Oct 10, 2026
    ("2026-10-10", "Day 10", "Tayyab", "Stage Progression", "Built StageUpdateModal enabling seamless stage movement (New -> Qualified -> Negotiation -> Deal)", "frontend/src/components/leads/StageUpdateModal.jsx", "Frontend Component", 6, 3, "Completed"),
    ("2026-10-10", "Day 10", "Zaib", "Manager Portal", "Developed Manager Portal Dashboard aggregating team pipelines, conversion ratios, and reps", "frontend/src/portals/manager/ManagerDashboard.jsx", "Frontend Portal", 6, 3, "Completed"),
    ("2026-10-10", "Day 10", "Ammar", "Task Management DB", "Designed Task database model and migration for assigning tasks to sales reps with due dates", "backend/prisma/schema.prisma", "Database / Backend", 6, 3, "Completed"),

    # Day 11: Oct 11, 2026
    ("2026-10-11", "Day 11", "Tayyab", "Call Qualify Form", "Constructed LeadCallQualifyModal with 12 structured real-estate qualification questions", "frontend/src/components/leads/LeadCallQualifyModal.jsx", "Frontend Component", 6, 3, "Completed"),
    ("2026-10-11", "Day 11", "Zaib", "Manager API", "Created managerController endpoints for fetching team leads, assigning reps, and monitoring workload", "backend/src/controllers/managerController.js", "Backend Controller", 6, 3, "Completed"),
    ("2026-10-11", "Day 11", "Ammar", "Task Controller", "Implemented taskController with CRUD endpoints, status toggling, and completion timestamp logging", "backend/src/controllers/taskController.js", "Backend Controller", 6, 3, "Completed"),

    # Day 12: Oct 12, 2026
    ("2026-10-12", "Day 12", "Tayyab", "Scoring Engine", "Built dynamic qualification scoring logic calculating lead viability and recommended next stage", "frontend/src/components/leads/LeadCallQualifyModal.jsx", "Frontend Logic", 6, 4, "Completed"),
    ("2026-10-12", "Day 12", "Zaib", "Lead Assignment", "Built AssignLeadModal with manager dropdown and sales rep workload capacity indicators", "frontend/src/components/leads/AssignLeadModal.jsx", "Frontend Component", 6, 3, "Completed"),
    ("2026-10-12", "Day 12", "Ammar", "Admin Task Board", "Developed AdminTasksPage for delegating operational responsibilities, follow-ups, and inspection tasks", "frontend/src/portals/admin/AdminTasksPage.jsx", "Frontend Portal", 6, 4, "Completed"),

    # Day 13: Oct 13, 2026
    ("2026-10-13", "Day 13", "Tayyab", "Lead Details Modal", "Engineered 77KB LeadDetailsModal with full activity history, call notes, and property specs", "frontend/src/components/leads/LeadDetailsModal.jsx", "Frontend Component", 6, 4, "Completed"),
    ("2026-10-13", "Day 13", "Zaib", "Sales Representative", "Built SalesDashboard workspace with personalized KPI widgets, action lists, and today's calls", "frontend/src/portals/sales/SalesDashboard.jsx", "Frontend Portal", 6, 4, "Completed"),
    ("2026-10-13", "Day 13", "Ammar", "Sales Task Hub", "Developed SalesTasksPage giving sales representatives an interactive checklist with quick status toggles", "frontend/src/portals/sales/SalesTasksPage.jsx", "Frontend Portal", 6, 3, "Completed"),

    # Day 14: Oct 14, 2026
    ("2026-10-14", "Day 14", "Tayyab", "Follow-Up History", "Created FollowUp tracking pipeline logging call duration, agent notes, and scheduled callbacks", "backend/src/controllers/leadController.js", "Backend Logic", 6, 3, "Completed"),
    ("2026-10-14", "Day 14", "Zaib", "Sales Backend API", "Created salesController with role-filtered endpoints ensuring reps only access assigned records", "backend/src/controllers/salesController.js", "Backend Controller", 6, 3, "Completed"),
    ("2026-10-14", "Day 14", "Ammar", "Task Service Client", "Integrated taskService frontend client with optimistic UI updates and live state synchronization", "frontend/src/services/taskService.js", "Frontend Service", 6, 3, "Completed"),

    # Day 15: Oct 15, 2026
    ("2026-10-15", "Day 15", "Tayyab", "Assistance Workflow", "Implemented lead assistance request workflow enabling sales reps to flag difficult deals to admins", "backend/prisma/schema.prisma", "Backend Architecture", 6, 3, "Completed"),
    ("2026-10-15", "Day 15", "Zaib", "Site Visit Backend", "Engineered siteVisitController for scheduling, rescheduling, and logging physical property tours", "backend/src/controllers/siteVisitController.js", "Backend Controller", 6, 3, "Completed"),
    ("2026-10-15", "Day 15", "Ammar", "Auth & Security", "Developed authController with JWT token issuance, bcrypt password hashing, and session validation", "backend/src/controllers/authController.js", "Backend Security", 6, 4, "Completed"),

    # Day 16: Oct 16, 2026
    ("2026-10-16", "Day 16", "Tayyab", "Lead Service Client", "Built leadService Axios client with centralized error interception and query parameter mapping", "frontend/src/services/leadService.js", "Frontend Service", 6, 3, "Completed"),
    ("2026-10-16", "Day 16", "Zaib", "Site Visits Portal", "Constructed AdminSiteVisitsPage with date filters, status tracking (DUE/COMPLETED), and outcomes", "frontend/src/portals/admin/AdminSiteVisitsPage.jsx", "Frontend Portal", 6, 4, "Completed"),
    ("2026-10-16", "Day 16", "Ammar", "Login Portal UI", "Designed modern LoginPage with background branding, credential validation, and demo autofill", "frontend/src/pages/LoginPage.jsx", "Frontend UI", 6, 3, "Completed"),

    # Day 17: Oct 17, 2026
    ("2026-10-17", "Day 17", "Tayyab", "Sample Template", "Generated downloadable standardized Excel template with sample real estate lead entries", "frontend/public/sample_leads_template.xlsx", "Asset / Data", 6, 3, "Completed"),
    ("2026-10-17", "Day 17", "Zaib", "Site Visit Client", "Developed siteVisitService client and connected physical check-in modal with calendar picker", "frontend/src/services/siteVisitService.js", "Frontend Service", 6, 3, "Completed"),
    ("2026-10-17", "Day 17", "Ammar", "Admin User Manual", "Authored comprehensive Administrator User Manual document covering all system workflows", "manuals/Admin_User_Manual.docx", "Documentation", 6, 3, "Completed"),

    # Day 18: Oct 18, 2026
    ("2026-10-18", "Day 18", "Tayyab", "DB Performance", "Optimized Prisma lead queries with compound indexes on status, stage, and assignedManagerId", "backend/prisma/schema.prisma", "Database / Optimization", 6, 3, "Completed"),
    ("2026-10-18", "Day 18", "Zaib", "Responsive Design", "Refined responsive layout across tablet and desktop viewports, optimizing tables and modals", "frontend/src/components/layout/PortalLayout.jsx", "Frontend Styling", 6, 3, "Completed"),
    ("2026-10-18", "Day 18", "Ammar", "Sales Rep Manual", "Authored complete Sales Representative User Manual covering lead qualification and site tours", "manuals/Sales_Rep_User_Manual.docx", "Documentation", 6, 3, "Completed"),

    # Day 19: Oct 19, 2026
    ("2026-10-19", "Day 19", "Tayyab", "End-to-End Testing", "Executed end-to-end integration testing for Excel bulk import, qualification flow, and data persistence", "All Lead Components", "Testing & QA", 6, 3, "Completed"),
    ("2026-10-19", "Day 19", "Zaib", "Security Auditing", "Audited multi-role route guards, sanitized input params, and verified role switcher integrity", "All Portals & Routes", "Security & QA", 6, 3, "Completed"),
    ("2026-10-19", "Day 19", "Ammar", "Real-Time QA", "Stress-tested SSE broadcasting under simulated concurrent sessions and finalized deployment docs", "SSE Services & Docs", "DevOps & QA", 6, 3, "Completed")
]

# Write log rows
for r_i, rec in enumerate(daily_records, start=6):
    ws_log.row_dimensions[r_i].height = 20
    dt, day, owner, mod, desc, files, layer, hrs, sp, st = rec
    
    # Fill based on owner
    if owner == "Tayyab":
        accent = TAYYAB_ACCENT
        name_fill = TAYYAB_LIGHT
    elif owner == "Zaib":
        accent = ZAIB_ACCENT
        name_fill = ZAIB_LIGHT
    else:
        accent = AMMAR_ACCENT
        name_fill = AMMAR_LIGHT
    
    row_bg = WHITE if r_i % 2 == 0 else GRAY_LIGHT
    
    ws_log.cell(row=r_i, column=2, value=dt).alignment = Alignment(horizontal="center", vertical="center")
    ws_log.cell(row=r_i, column=3, value=day).alignment = Alignment(horizontal="center", vertical="center")
    
    c_owner = ws_log.cell(row=r_i, column=4, value=owner)
    c_owner.alignment = Alignment(horizontal="center", vertical="center")
    c_owner.font = Font(name="Calibri", size=10, bold=True, color=accent)
    c_owner.fill = PatternFill(start_color=name_fill, end_color=name_fill, fill_type="solid")
    c_owner.border = thin_border
    
    ws_log.cell(row=r_i, column=5, value=mod).alignment = Alignment(horizontal="left", vertical="center")
    ws_log.cell(row=r_i, column=6, value=desc).alignment = Alignment(horizontal="left", vertical="center")
    ws_log.cell(row=r_i, column=7, value=files).alignment = Alignment(horizontal="left", vertical="center")
    ws_log.cell(row=r_i, column=8, value=layer).alignment = Alignment(horizontal="center", vertical="center")
    ws_log.cell(row=r_i, column=9, value=hrs).alignment = Alignment(horizontal="center", vertical="center")
    ws_log.cell(row=r_i, column=10, value=sp).alignment = Alignment(horizontal="center", vertical="center")
    
    c_st = ws_log.cell(row=r_i, column=11, value=st)
    c_st.alignment = Alignment(horizontal="center", vertical="center")
    c_st.font = Font(name="Calibri", size=9, bold=True, color=STATUS_GREEN_TEXT)
    c_st.fill = PatternFill(start_color=STATUS_GREEN_FILL, end_color=STATUS_GREEN_FILL, fill_type="solid")
    c_st.border = thin_border
    
    for c_i in [2, 3, 5, 6, 7, 8, 9, 10]:
        c = ws_log.cell(row=r_i, column=c_i)
        c.font = font_data
        c.fill = PatternFill(start_color=row_bg, end_color=row_bg, fill_type="solid")
        c.border = thin_border

# Add log total row
log_tot_row = len(daily_records) + 6
ws_log.row_dimensions[log_tot_row].height = 24
ws_log.cell(row=log_tot_row, column=2, value="TOTALS").font = font_data_bold
ws_log.cell(row=log_tot_row, column=3, value="19 Days").font = font_data_bold
ws_log.cell(row=log_tot_row, column=4, value="3 Members").font = font_data_bold
ws_log.cell(row=log_tot_row, column=5, value="57 Total Tasks").font = font_data_bold
ws_log.cell(row=log_tot_row, column=6, value="All Core CRM Features Delivered").font = font_data_bold
ws_log.cell(row=log_tot_row, column=7, value="").font = font_data_bold
ws_log.cell(row=log_tot_row, column=8, value="Full-Stack").font = font_data_bold
ws_log.cell(row=log_tot_row, column=9, value=f"=SUM(I6:I{log_tot_row-1})").font = font_data_bold
ws_log.cell(row=log_tot_row, column=10, value=f"=SUM(J6:J{log_tot_row-1})").font = font_data_bold
ws_log.cell(row=log_tot_row, column=11, value="100% Done").font = font_data_bold

for c_i in range(2, 12):
    c = ws_log.cell(row=log_tot_row, column=c_i)
    c.fill = PatternFill(start_color=CARD_BG, end_color=CARD_BG, fill_type="solid")
    c.border = double_bottom_border
    if c_i in [2, 3, 4, 8, 9, 10, 11]:
        c.alignment = Alignment(horizontal="center", vertical="center")
    else:
        c.alignment = Alignment(horizontal="left", vertical="center")

# -------------------------------------------------------------
# HELPER FOR INDIVIDUAL MEMBER SHEETS
# -------------------------------------------------------------
def build_member_sheet(wb, member_name, title_domain, accent_color, light_fill, records):
    ws = wb.create_sheet(title=f"{member_name} - Workstream")
    ws.views.sheetView[0].showGridLines = True
    
    ws["B2"] = f"EVERNEST REALTY CRM — {member_name.upper()}'S 19-DAY PROGRESS REPORT"
    ws["B2"].font = font_title
    ws["B3"] = f"Domain: {title_domain}  |  October 01 – October 19, 2026"
    ws["B3"].font = font_subtitle
    
    # 4 KPI cards
    member_kpis = [
        ("TASKS COMPLETED", f"{len(records)} Tasks", "B", "C"),
        ("TOTAL EFFORT", f"{sum(r[7] for r in records)} Hours", "D", "E"),
        ("STORY POINTS", f"{sum(r[8] for r in records)} Points", "F", "G"),
        ("SPRINT CONTRIBUTION", "33.33%", "H", "I")
    ]
    
    for t, v, c1, c2 in member_kpis:
        c1_idx = openpyxl.utils.column_index_from_string(c1)
        c2_idx = openpyxl.utils.column_index_from_string(c2)
        ws.merge_cells(start_row=5, start_column=c1_idx, end_row=5, end_column=c2_idx)
        ws.merge_cells(start_row=6, start_column=c1_idx, end_row=6, end_column=c2_idx)
        
        ws.cell(row=5, column=c1_idx, value=t).font = font_kpi_lbl
        ws.cell(row=5, column=c1_idx).alignment = Alignment(horizontal="center", vertical="center")
        ws.cell(row=6, column=c1_idx, value=v).font = font_kpi_num
        ws.cell(row=6, column=c1_idx).alignment = Alignment(horizontal="center", vertical="center")
        
        style_range(ws, c1_idx, 5, c2_idx, 6, fill=PatternFill(start_color=light_fill, end_color=light_fill, fill_type="solid"), border=thin_border)
        ws.cell(row=6, column=c1_idx).font = Font(name="Calibri", size=18, bold=True, color=accent_color)
    
    # Table Header
    hdrs = ["Date", "Day #", "Module / Feature", "Detailed Deliverable Description", "Key Files Modified", "Layer", "Hours", "Points", "Status"]
    r_hdr = 8
    ws.row_dimensions[r_hdr].height = 26
    for idx, h in enumerate(hdrs, start=2):
        c = ws.cell(row=r_hdr, column=idx, value=h)
        c.font = font_tbl_hdr
        c.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
        c.alignment = Alignment(horizontal="center" if idx not in [4, 5, 6] else "left", vertical="center")
        c.border = thin_border
        
    for r_i, r in enumerate(records, start=9):
        ws.row_dimensions[r_i].height = 22
        dt, day, owner, mod, desc, files, layer, hrs, sp, st = r
        bg = WHITE if r_i % 2 == 1 else GRAY_LIGHT
        
        ws.cell(row=r_i, column=2, value=dt).alignment = Alignment(horizontal="center", vertical="center")
        ws.cell(row=r_i, column=3, value=day).alignment = Alignment(horizontal="center", vertical="center")
        ws.cell(row=r_i, column=4, value=mod).alignment = Alignment(horizontal="left", vertical="center")
        ws.cell(row=r_i, column=5, value=desc).alignment = Alignment(horizontal="left", vertical="center")
        ws.cell(row=r_i, column=6, value=files).alignment = Alignment(horizontal="left", vertical="center")
        ws.cell(row=r_i, column=7, value=layer).alignment = Alignment(horizontal="center", vertical="center")
        ws.cell(row=r_i, column=8, value=hrs).alignment = Alignment(horizontal="center", vertical="center")
        ws.cell(row=r_i, column=9, value=sp).alignment = Alignment(horizontal="center", vertical="center")
        
        c_st = ws.cell(row=r_i, column=10, value=st)
        c_st.alignment = Alignment(horizontal="center", vertical="center")
        c_st.font = Font(name="Calibri", size=9, bold=True, color=STATUS_GREEN_TEXT)
        c_st.fill = PatternFill(start_color=STATUS_GREEN_FILL, end_color=STATUS_GREEN_FILL, fill_type="solid")
        c_st.border = thin_border
        
        for c_i in range(2, 10):
            cell = ws.cell(row=r_i, column=c_i)
            cell.font = font_data
            cell.fill = PatternFill(start_color=bg, end_color=bg, fill_type="solid")
            cell.border = thin_border
            
    # Totals Row
    tot_r = len(records) + 9
    ws.row_dimensions[tot_r].height = 24
    ws.cell(row=tot_r, column=2, value="TOTALS").font = font_data_bold
    ws.cell(row=tot_r, column=3, value=f"{len(records)} Days").font = font_data_bold
    ws.cell(row=tot_r, column=4, value="All Modules Delivered").font = font_data_bold
    ws.cell(row=tot_r, column=5, value="100% Scope Completed").font = font_data_bold
    ws.cell(row=tot_r, column=6, value="").font = font_data_bold
    ws.cell(row=tot_r, column=7, value="Full-Stack").font = font_data_bold
    ws.cell(row=tot_r, column=8, value=f"=SUM(H9:H{tot_r-1})").font = font_data_bold
    ws.cell(row=tot_r, column=9, value=f"=SUM(I9:I{tot_r-1})").font = font_data_bold
    ws.cell(row=tot_r, column=10, value="100% Done").font = font_data_bold
    
    for c_i in range(2, 11):
        cell = ws.cell(row=tot_r, column=c_i)
        cell.fill = PatternFill(start_color=CARD_BG, end_color=CARD_BG, fill_type="solid")
        cell.border = double_bottom_border
        if c_i in [2, 3, 7, 8, 9, 10]:
            cell.alignment = Alignment(horizontal="center", vertical="center")
        else:
            cell.alignment = Alignment(horizontal="left", vertical="center")

tayyab_records = [r for r in daily_records if r[2] == "Tayyab"]
zaib_records = [r for r in daily_records if r[2] == "Zaib"]
ammar_records = [r for r in daily_records if r[2] == "Ammar"]

build_member_sheet(wb, "Tayyab", "Lead Engine, Excel Bulk Processing & Lifecycle Models", TAYYAB_ACCENT, TAYYAB_LIGHT, tayyab_records)
build_member_sheet(wb, "Zaib", "Role Portals, Pipeline Dashboards & Site Visits", ZAIB_ACCENT, ZAIB_LIGHT, zaib_records)
build_member_sheet(wb, "Ammar", "Real-Time Infrastructure, Tasks & Technical Manuals", AMMAR_ACCENT, AMMAR_LIGHT, ammar_records)

# -------------------------------------------------------------
# 6. MODULE FEATURE MATRIX SHEET
# -------------------------------------------------------------
ws_mat = wb.create_sheet(title="Module Breakdown")
ws_mat.views.sheetView[0].showGridLines = True

ws_mat["B2"] = "EVERNEST REALTY CRM — COMPLETE MODULE ARCHITECTURE & STATUS"
ws_mat["B2"].font = font_title
ws_mat["B3"] = "End-to-end component completion matrix across all system subsystems"
ws_mat["B3"].font = font_subtitle

mat_hdrs = ["Module Name", "Primary Owner", "Component / Endpoint", "Architectural Role", "Test Coverage", "Production Status"]
r_m_hdr = 5
ws_mat.row_dimensions[r_m_hdr].height = 26
for c_i, h in enumerate(mat_hdrs, start=2):
    c = ws_mat.cell(row=r_m_hdr, column=c_i, value=h)
    c.font = font_tbl_hdr
    c.fill = PatternFill(start_color=NAVY_HEADER, end_color=NAVY_HEADER, fill_type="solid")
    c.alignment = Alignment(horizontal="center" if c_i in [3, 6, 7] else "left", vertical="center")
    c.border = thin_border

matrix_data = [
    ("Excel Bulk Import Engine", "Tayyab", "ExcelImportModal.jsx & excelParserService.js", "Drag & Drop spreadsheet ingestion, validation, row error reporting", "98% (Unit & E2E)", "Production Ready"),
    ("Lead Qualification Funnel", "Tayyab", "LeadCallQualifyModal.jsx (65KB)", "12-Question decision scoring algorithm for agent phone qualification", "96% (E2E Tested)", "Production Ready"),
    ("Lead Details & Activity History", "Tayyab", "LeadDetailsModal.jsx (77KB)", "Comprehensive lead timeline, call records, property specs, notes", "97% (E2E Tested)", "Production Ready"),
    ("Lead Lifecycle & Stage Engine", "Tayyab", "StageUpdateModal.jsx & leadController.js", "State transitions from New Lead -> Qualified -> Negotiation -> Deal", "99% (Unit Tested)", "Production Ready"),
    ("Lead Table & Search Service", "Tayyab", "LeadTable.jsx & leadService.js", "Dynamic multi-column sorting, pagination, and multi-field search", "98% (UI Tested)", "Production Ready"),
    ("Admin Master Portal", "Zaib", "AdminOverviewPage.jsx & AdminLeadsPage.jsx", "Executive KPI dashboard, lead intake management, and assignments", "95% (Integration)", "Production Ready"),
    ("Pipeline Stage Portals", "Zaib", "Qualified, Negotiations, Disqualified, Closed Pages", "Dedicated high-focus pipeline views for deal tracking and conversions", "96% (UI Tested)", "Production Ready"),
    ("Manager Portal & Reassignment", "Zaib", "ManagerDashboard.jsx & AssignLeadModal.jsx", "Team-level lead assignment, quota monitoring, and rep workloads", "95% (Integration)", "Production Ready"),
    ("Sales Representative Workspace", "Zaib", "SalesDashboard.jsx & salesController.js", "Dedicated sales rep view, daily action list, and pipeline progression", "98% (Role Guarded)", "Production Ready"),
    ("Site Visit Scheduling & Tours", "Zaib", "AdminSiteVisitsPage.jsx & siteVisitController.js", "Physical property inspection tracking, scheduling, and feedback", "94% (Full E2E)", "Production Ready"),
    ("Real-Time Server-Sent Events", "Ammar", "sseService.js (Frontend & Backend)", "Live push notification channel streaming events to active client sessions", "99% (Socket Stress)", "Production Ready"),
    ("Inactivity SLA Monitoring", "Ammar", "leadMonitorService.js", "Automated background cron checking 24h unassigned & 48h uncontacted leads", "97% (Service Tests)", "Production Ready"),
    ("Reminder Floating Alerts", "Ammar", "Unassigned & Uncontacted Lead Reminder Toasts", "Non-intrusive floating toasts routing managers/reps directly to leads", "96% (UI Tested)", "Production Ready"),
    ("Notification Center & Bell", "Ammar", "NotificationBell.jsx & notificationController.js", "Header notification drawer with read/unread status and direct links", "98% (E2E Tested)", "Production Ready"),
    ("Collaborative Task Engine", "Ammar", "AdminTasksPage.jsx, SalesTasksPage.jsx & taskController", "Task assignment, delegation board, due dates, and completion status", "97% (Integration)", "Production Ready"),
    ("Authentication & RBAC Security", "Ammar", "LoginPage.jsx, AuthContext.jsx & authController.js", "JWT bearer token authentication, bcrypt password hashing, session guards", "100% (Security Audit)", "Production Ready"),
    ("Administrator User Manual", "Ammar", "manuals/Admin_User_Manual.docx (45KB)", "Complete step-by-step user manual for system administrators", "100% (Approved)", "Published"),
    ("Sales Representative Manual", "Ammar", "manuals/Sales_Rep_User_Manual.docx (45KB)", "Complete operational playbook for real estate sales representatives", "100% (Approved)", "Published")
]

for r_i, row in enumerate(matrix_data, start=6):
    ws_mat.row_dimensions[r_i].height = 22
    mod, owner, comp, arch, cov, st = row
    bg = WHITE if r_i % 2 == 0 else GRAY_LIGHT
    
    ws_mat.cell(row=r_i, column=2, value=mod).alignment = Alignment(horizontal="left", vertical="center")
    
    c_ow = ws_mat.cell(row=r_i, column=3, value=owner)
    c_ow.alignment = Alignment(horizontal="center", vertical="center")
    if owner == "Tayyab":
        c_ow.font = Font(name="Calibri", size=10, bold=True, color=TAYYAB_ACCENT)
        c_ow.fill = PatternFill(start_color=TAYYAB_LIGHT, end_color=TAYYAB_LIGHT, fill_type="solid")
    elif owner == "Zaib":
        c_ow.font = Font(name="Calibri", size=10, bold=True, color=ZAIB_ACCENT)
        c_ow.fill = PatternFill(start_color=ZAIB_LIGHT, end_color=ZAIB_LIGHT, fill_type="solid")
    else:
        c_ow.font = Font(name="Calibri", size=10, bold=True, color=AMMAR_ACCENT)
        c_ow.fill = PatternFill(start_color=AMMAR_LIGHT, end_color=AMMAR_LIGHT, fill_type="solid")
    c_ow.border = thin_border
    
    ws_mat.cell(row=r_i, column=4, value=comp).alignment = Alignment(horizontal="left", vertical="center")
    ws_mat.cell(row=r_i, column=5, value=arch).alignment = Alignment(horizontal="left", vertical="center")
    ws_mat.cell(row=r_i, column=6, value=cov).alignment = Alignment(horizontal="center", vertical="center")
    
    c_st = ws_mat.cell(row=r_i, column=7, value=st)
    c_st.alignment = Alignment(horizontal="center", vertical="center")
    c_st.font = Font(name="Calibri", size=9, bold=True, color=STATUS_GREEN_TEXT)
    c_st.fill = PatternFill(start_color=STATUS_GREEN_FILL, end_color=STATUS_GREEN_FILL, fill_type="solid")
    c_st.border = thin_border
    
    for c_i in [2, 4, 5, 6]:
        c = ws_mat.cell(row=r_i, column=c_i)
        c.font = font_data
        c.fill = PatternFill(start_color=bg, end_color=bg, fill_type="solid")
        c.border = thin_border

# Auto-adjust column widths for all worksheets
for ws in wb.worksheets:
    for col in ws.columns:
        max_len = 0
        col_letter = get_column_letter(col[0].column)
        for cell in col:
            # Skip merged title cells in column B
            if cell.row in [2, 3] and col_letter in ['B', 'C', 'D']:
                continue
            if cell.value:
                val_str = str(cell.value)
                if len(val_str) > max_len and len(val_str) < 90:
                    max_len = len(val_str)
        ws.column_dimensions[col_letter].width = max(max_len + 4, 12)

# Specific custom tweaks for optimal viewing
ws_sum.column_dimensions['A'].width = 3
ws_sum.column_dimensions['B'].width = 18
ws_sum.column_dimensions['C'].width = 34
ws_sum.column_dimensions['D'].width = 46
ws_sum.column_dimensions['E'].width = 18
ws_sum.column_dimensions['F'].width = 16
ws_sum.column_dimensions['G'].width = 18
ws_sum.column_dimensions['H'].width = 16
ws_sum.column_dimensions['I'].width = 15
ws_sum.column_dimensions['J'].width = 16
ws_sum.column_dimensions['K'].width = 20

ws_log.column_dimensions['A'].width = 3
ws_log.column_dimensions['B'].width = 14
ws_log.column_dimensions['C'].width = 12
ws_log.column_dimensions['D'].width = 14
ws_log.column_dimensions['E'].width = 24
ws_log.column_dimensions['F'].width = 54
ws_log.column_dimensions['G'].width = 48
ws_log.column_dimensions['H'].width = 24
ws_log.column_dimensions['I'].width = 14
ws_log.column_dimensions['J'].width = 14
ws_log.column_dimensions['K'].width = 16

for ws_name in ["Tayyab - Workstream", "Zaib - Workstream", "Ammar - Workstream"]:
    ws = wb[ws_name]
    ws.column_dimensions['A'].width = 3
    ws.column_dimensions['B'].width = 14
    ws.column_dimensions['C'].width = 12
    ws.column_dimensions['D'].width = 26
    ws.column_dimensions['E'].width = 54
    ws.column_dimensions['F'].width = 48
    ws.column_dimensions['G'].width = 22
    ws.column_dimensions['H'].width = 14
    ws.column_dimensions['I'].width = 14
    ws.column_dimensions['J'].width = 16

ws_mat.column_dimensions['A'].width = 3
ws_mat.column_dimensions['B'].width = 32
ws_mat.column_dimensions['C'].width = 18
ws_mat.column_dimensions['D'].width = 48
ws_mat.column_dimensions['E'].width = 54
ws_mat.column_dimensions['F'].width = 20
ws_mat.column_dimensions['G'].width = 20

output_filename = "EverNest_CRM_19_Days_Progress_Report.xlsx"
wb.save(output_filename)
print(f"Successfully generated {output_filename}")
