# HDFC Bank Career Hub - Internship Platform

An enterprise-grade, clean, professional, light-themed MERN stack platform designed for **HDFC Bank** in full compliance with the Functional Requirements Document (FRD) and Workflow Specifications.

---

## 🌟 Key Features & Workflow Architecture

### 1. Course Completion & Dynamic Pool Division
- Learners completing certified courses on LMS automatically land into two pools based on their curriculum:
  - **Internship Pool** (Practical 8–12 week operational tracks: Branch Banking, Retail Assets, Agri & Rural Operations)
  - **Placement Pool** (Direct talent acquisition tracks: Wealth Advisory, Corporate Credit & Risk Underwriting)
- Placement Team has real-time visibility into student counts, average scores, and mapping status across both pools.

### 2. Placement Team Portal
- **Pool Management & Allocation**:
  - Filter by Pool (`Internship Pool` vs `Placement Pool`), course name, score, and status (`READY_FOR_MAPPING`, `MAPPED`, `IN_PROGRESS`).
  - Single and bulk candidate allocation to active mentors and centres.
- **Automated Mentor Email Dispatch**:
  - Upon assigning students, an official HDFC Bank collated notification email is automatically generated and dispatched to the mentor containing full candidate details: **Student Name, Student ID, Course Name, Course Score (%), Email, Mobile Number, Track/Pool, and Mapped Branch**.
  - Complete email dispatch history and HTML audit logs are accessible directly within the portal.
- **Mentor Master Data Configuration**:
  - Configure mentor profiles, designations, department, capacity limits, and assign training branches.
- **Centre Master & Interactive Leaflet Map**:
  - Every HDFC Bank centre/branch is mapped with exact **Latitude and Longitude** coordinates across Mumbai, Delhi, Bengaluru, Chennai, Pune, Hyderabad, Lucknow, etc.
  - Interactive map with custom HDFC-blue and red pins, radius geofence display, branch capacity, and click-to-zoom location details.

### 3. Student / Employee Portal
- **Dashboard Overview**:
  - View completed course name and distinction score badge (e.g., `92.5%`).
  - View assigned Mentor profile with designation, official phone, and email.
  - View assigned HDFC Bank Branch/Centre with code, address, coordinates, and direct Google Maps directions link.
- **Daily Attendance Marking**:
  - One-click **"Mark Present Today"** button with automatic GPS geofence verification.
  - Automatically logged as `PRESENT` upon marking with timestamp.
  - Live attendance compliance gauge (minimum 75% required for certificate release as per FRD).
  - Complete attendance log table with dates and check-in times.
- **Goal Completion Workflow**:
  - View weekly goals and deliverables set for the internship.
  - Mark goal as complete with submission notes/evidence; status automatically changes to **"Pending Mentor Approval"**.
  - View mentor approval status and constructive evaluation feedback.
- **Daily Activity Log**:
  - Interactive work diary to record tasks completed, key banking learnings, hours logged (default 8 hrs), and challenges faced.
- **Leave Application**:
  - Apply for Casual, Sick, Exam, or Emergency leaves with start/end dates and justifications.
  - Automatically routed to mentor for review; approved leaves log attendance status as `LEAVE`.

### 4. Mentor Portal
- **Dashboard & KPIs**:
  - Total assigned mentees, pending goal approvals count, pending leave requests count, today's attendance count.
- **Mentees Directory**:
  - View all assigned candidates, their course scores, branch allocation, attendance percentage, and goal progress.
  - **Mentee 360° Profile**: In-depth view of candidate deliverables, attendance logs, daily work journals, and **T-1 Milestone Hireability Decision** (Hireable for ATS onboarding, Talent Pool / Warm Lead, or Not Hireable).
- **Goal Review Workflow**:
  - Inspect submitted deliverables with candidate's notes.
  - One-click **Approve** or **Disapprove / Request Revision** with mentor remarks.
- **Leave Approvals**:
  - Review pending leave applications and Approve / Reject with justification remarks.
- **Placement Team Allocation Mailbox**:
  - View the collated roster emails received from the Placement Team upon student mapping.

---

## 🛠️ Tech Stack

- **Backend**: Node.js, Express.js, Mongoose, JWT authentication, bcryptjs, Nodemailer
- **Database**: MongoDB (configured via `.env` with automatic in-memory fallback for zero-configuration standalone testing)
- **Frontend**: React 18, Vite, Tailwind CSS, Leaflet (interactive OpenStreetMap integration with exact lat/long pins), Lucide React icons

---

## 🚀 Quick Start Guide

### 1. Backend Setup
```bash
cd backend
npm install
node src/server.js
```
The backend will run on `http://localhost:5001`.

#### Environment Configuration (`backend/.env`):
```env
PORT=5001
MONGODB_URI=mongodb://localhost:27017/hdfc_internship_portal
JWT_SECRET=hdfc_bank_super_secure_jwt_secret_key_2026
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```
> **Note**: You can store your own MongoDB URL in `MONGODB_URI`. If a local MongoDB instance is not running, the backend seamlessly initializes an in-memory database and auto-seeds all HDFC Bank master data!

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 👥 Demo Accounts (Pre-configured)

Use the built-in **"Switch Role"** dropdown in the top header or log in manually with password `hdfc@123`:

| Role | Name | Email | Persona Details |
|------|------|-------|-----------------|
| **Placement Team** | Vikram Malhotra | `deliveryhead@hdfcbank.com` | Manages Pools, Mentor Master, Geo-mapped Centres, Student Allocation & Email Dispatch |
| **Mentor** | Rohit Sharma | `rohit.sharma@hdfcbank.com` | VP & Cluster Head (Nariman Point & BKC Mumbai). Reviews goals, leaves & hireability |
| **Mentor** | Priya Nair | `priya.nair@hdfcbank.com` | Senior Area Manager - Retail Loans (Bengaluru Flagship) |
| **Mentor** | Amitabh Verma | `amitabh.verma@hdfcbank.com` | Regional Head - Agri & Rural Hub (Lucknow & Delhi) |
| **Mentor** | Ananya Deshmukh | `ananya.deshmukh@hdfcbank.com` | Chief Risk Officer - Underwriting (Pune & Mumbai) |
| **Student** | Aarav Mehta | `aarav.mehta@example.com` | **Internship Pool** (Score: 92.5%, Branch Banking Track, Mapped to Rohit Sharma) |
| **Student** | Ishita Roy | `ishita.roy@example.com` | **Placement Pool** (Score: 96.0%, Wealth & Advisory Track, Mapped to Ananya Deshmukh) |
| **Student** | Aditya Gupta | `aditya.gupta@example.com` | **Internship Pool** (Score: 89.0%, Unmapped - Ready for Mapping Test) |
| **Student** | Devansh Singhania | `devansh.singhania@example.com` | **Placement Pool** (Score: 91.5%, Unmapped - Ready for Mapping Test) |
