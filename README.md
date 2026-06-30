# 🏛️ Community Hero — IGRS

### Integrated Grievance Redressal System

**Vibe2Ship Hackathon 2026 · Problem Statement 2 · Community Hero: Hyperlocal Problem Solver**

> A dual-role autonomous civic grievance platform modeled after the Tamil Nadu CMO Helpline — connecting citizens with municipal departments through a \*\*7-agent Gemini AI pipeline\*\*, real-time Cloud Firestore pub/sub triggers, and Google Maps location intelligence.

\---

## 🔗 Links

|Resource|URL|
|-|-|
|🌐 Live Application|https://community-hero-706228787850.us-west1.run.app|
|📄 Google Doc (Submission)|https://docs.google.com/document/d/e/2PACX-1vQpICR3N5A5veAdP4zmZCca5g2mDOCiBwpLfn1T0uFQZoC0sw4RSovV5ZD2H5YJy1U8HaGMi63H671I/pub|
|🎯 Problem Statement|PS2 — Community Hero: Hyperlocal Problem Solver|

\---

## 🚀 Quick Demo Access

### 👤 Citizen Login

Two ways to access the citizen interface:

**Option A — Instant Demo Bypass (Recommended for judges)**

1. Go to the **Login** page → **Citizen** tab
2. Click **"Fast-Track Citizen Demo Bypass (Jeffin Josva)"**
3. You are immediately logged in as Jeffin Josva (150 XP, active badges)

**Option B — Interactive SMS OTP**

1. Go to **Login** → **Citizen** tab
2. Enter any name and any phone number (e.g. `9876543210`)
3. Click **Request Verification OTP**
4. Enter demo code: `1234` or `123456`

\---

### 👮 Government Official Login

**Evaluator Demo Shortcuts (one-click, Firebase Auth backed)**

|Department|Email|Password|Officer|
|-|-|-|-|
|Highways / PWD|`highways.officer@tnega.org`|`IgrsDemo2026`|S. Elango — Divisional Engineer, Roads Maintenance|
|Municipal Admin \& Water Supply (MAWS)|`maws.officer@tnega.org`|`IgrsDemo2026`|M. Ramya — Executive Engineer / Divisional Officer|

> Click the shortcut buttons on the \*\*Official\*\* tab, or enter credentials manually.

**Custom Official Registration**

Register any official on-the-fly:

1. Go to **Login** → **Official** tab
2. Enter any email ending in `@tnega.org` or `@tn.gov.in`
3. Choose any secure password
4. Select your department and designation from the dropdowns
5. Click **Verify Official Authority** — account is provisioned instantly

\---

## 📋 Problem Statement

**PS2: Community Hero — Hyperlocal Problem Solver**

Communities frequently face issues such as potholes, water leakages, damaged streetlights, waste management concerns, and public infrastructure challenges. Reporting these issues is often fragmented, difficult to track, and lacks transparency.

**Challenge:** Build a platform that enables citizens to **Identify → Report → Validate → Track → Resolve** community issues through collaboration, data, and intelligent automation.

\---

## ✨ Key Features

### 🗺️ Google Maps Civic Intelligence Layer

* Full-bleed Google Maps canvas with custom severity-coded markers

  * 🟢 Green: Severity 1–3 (Low impact)
  * 🟡 Amber: Severity 4–6 (Medium, SLA active)
  * 🔴 Red: Severity 7–10 (Critical, immediate routing)
  * 🔒 Violet lock: DVAC / private anti-corruption complaints
* Click-to-coordinate: tap anywhere on the map to auto-fill GPS fields in the report form
* InfoWindow popups with ticket metadata on pin click
* Category filters, district filters, hotspot density overlay, and map legend

### 📝 Under-3-Taps Citizen Reporting

* **India Pincode Autocomplete**: enter a 6-digit postal code → state, district, taluk, post office auto-filled via live Indian Postal API
* **Tamil Nadu CMO department taxonomy**: cascading hierarchy (Revenue, MAWS, PWD, DVAC, Home, Health, Highways) with sub-categories and dynamic SLA preview
* **DVAC Anti-Corruption Toggle**: marks complaint as private — hidden from all public views, routed only to DVAC officers
* Drag-and-drop photo upload with canvas-based compression (max 800px / 70% JPEG) to stay within Firestore limits

### 🤖 7-Agent Autonomous AI Pipeline

All agents are **event-driven** — they fire on Firestore document writes, not button clicks.

|Agent|Trigger|Output|
|-|-|-|
|**Intake Classification**|New ticket submitted|Severity 1–10, department routing, SLA estimate|
|**Vision Repair Auditor**|Officer uploads resolution photo|VERIFIED / DISPUTED / INCONCLUSIVE + visual evidence|
|**Resolution Summarizer**|VERIFIED verdict returned|Formal 2-sentence TN govt-style certificate text|
|**Periodic Insights**|Manual trigger or cron|Geographic clusters, department velocity trends|
|**Citizen Q\&A Guide (RAG)**|Citizen submits support query|Live Firestore-grounded answer|
|**District Briefing**|Officer clicks Generate Report|4-section executive brief for District Collector|
|**Petition Drafter**|Citizen clicks Generate Petition|Legal petition citing constitutional rights|

Live agent decisions are visible in the **Agent Activity Ticker** (bottom of map) and the **Autonomous Agents** tab.

### 👮 Department Officer Portal (Triage HQ)

* Firebase Auth domain-restricted login (`@tnega.org` / `@tn.gov.in` only)
* Department-filtered triage queue sorted by AI priority score
* **4-step resolution workflow**: Investigating → Work In Progress → Resolved (upload photo) → Vision Audit
* Department analytics: SLA compliance, resolution velocity, spatial heatmaps, Gemini-powered briefings

### 🔒 DVAC Anti-Corruption Whistleblower Channel

* Private complaints shown as violet lock icons on map — no metadata exposed
* Confidential access screen shown to non-DVAC visitors on ticket URLs
* Full lifecycle management restricted to authenticated DVAC Superintendent officers

### 📸 Gemini Vision Before/After Repair Audit

* Interactive drag slider comparing complaint photo vs. resolution photo
* Automatic Gemini Vision comparison on officer resolution upload
* Verdict badge (`VERIFIED` / `DISPUTED` / `INCONCLUSIVE`) + one-sentence visual evidence shown publicly

### 🏆 Resolution Certificate

* Triggered on `VERIFIED` Vision Audit verdict
* Contains: TN state emblem, IAS commissioner signature line, Gemini-written summary, verification QR code, unique Certificate ID
* Inline preview, print-ready layout, and HTML download

### 🔔 Real-Time Citizen Notifications

* Firestore `onSnapshot` listener — status updates delivered in under 1 second
* Bell icon with red unread badge; notification dropdown with type-coded items
* Triggered on every officer status change (Investigating, In Progress, Resolved)

### 📊 Impact Dashboard \& Gamification

* Recharts bar + pie charts: department ticket volume, SLA fulfillment, resolution velocity
* District Briefing Generator: select district → Gemini returns 4-section policy brief
* Citizen leaderboard: XP points, tier badges (Civic Hero, Community Beacon, Neighborhood Champion)

\---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    CITIZEN / OFFICER BROWSER                │
│  React 18 + Vite + Tailwind CSS + @vis.gl/react-google-maps │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP / REST
┌──────────────────────────▼──────────────────────────────────┐
│           EXPRESS.JS SERVER (Cloud Run — dynamic PORT)       │
│  /api/tickets  /api/agents  /api/admin  /api/external        │
└──────┬──────────────┬──────────────┬───────────────┬─────────┘
       │              │              │               │
  ┌────▼───┐   ┌──────▼──────┐  ┌───▼──────┐  ┌────▼──────────┐
  │ Gemini │   │   Firestore  │  │ Firebase │  │  Google Maps  │
  │  1.5   │   │  (pub/sub    │  │   Auth   │  │  JavaScript   │
  │ Flash  │   │   triggers)  │  │  domain  │  │     API       │
  │ 7 agents   │  real-time   │  │ restrict │  │  custom pins  │
  └────────┘   └─────────────┘  └──────────┘  └───────────────┘
```

### Agent Pipeline Flow

```
Citizen submits ticket
        │
        ▼
Firestore write (tickets collection)
        │
        ▼
Intake Classification Agent ──► Gemini 1.5 Flash (multimodal)
        │                        Returns: category, severity, SLA, dept
        ▼
Ticket updated in Firestore
        │
        ▼
Officer reviews → Uploads resolution photo
        │
        ▼
Vision Repair Auditor ──► Gemini Vision (before + after photos)
        │                   Returns: VERIFIED / DISPUTED / INCONCLUSIVE
        ▼
Resolution Summarizer ──► Gemini (formal TN govt certificate text)
        │
        ▼
Citizen notification pushed via Firestore onSnapshot
        │
        ▼
Resolution Certificate unlocked on /issue/:id
```

\---

## 🛠️ Local Development Setup

### Prerequisites

* Node.js 18+
* npm or yarn
* A Google Cloud project with the following APIs enabled:

  * Gemini API
  * Firebase (Firestore + Authentication)
  * Google Maps JavaScript API

### 1\. Clone the repository

```bash
git clone https://github.com/Jeffin2007/Vibe2Ship.git
cd community-hero-igrs
```

### 2\. Install dependencies

```bash
npm install
```

### 3\. Environment variables

Create a `.env` file in the project root:

```env
# Google Gemini
GEMINI\_API\_KEY=your\_gemini\_api\_key\_here

# Firebase (client-side)
VITE\_FIREBASE\_API\_KEY=your\_firebase\_api\_key
VITE\_FIREBASE\_AUTH\_DOMAIN=your\_project.firebaseapp.com
VITE\_FIREBASE\_PROJECT\_ID=your\_project\_id
VITE\_FIREBASE\_STORAGE\_BUCKET=your\_project.appspot.com
VITE\_FIREBASE\_MESSAGING\_SENDER\_ID=your\_sender\_id
VITE\_FIREBASE\_APP\_ID=your\_app\_id

# Google Maps
VITE\_GOOGLE\_MAPS\_KEY=your\_google\_maps\_api\_key

# Seed protection
SEED\_SECRET=igrs-demo-2026

# Server port (Cloud Run sets this automatically)
PORT=3000
```

### 4\. Run in development mode

```bash
npm run dev
```

The app starts at `http://localhost:5173` (Vite) with the Express backend at `http://localhost:3000`.

### 5\. Build for production

```bash
npm run build
```

### 6\. Restore demo seed data

```bash
curl -X POST http://localhost:3000/api/admin/reset-seed \\
  -H "x-seed-key: igrs-demo-2026"
```

This restores 20 pre-seeded Tamil Nadu civic tickets across Chennai, Coimbatore, Trichy, and Madurai.

\---

## 🏢 Google Technologies

### 1\. Gemini API (`gemini-1.5-flash`)

Used across all 7 autonomous agents:

* **Multimodal (photo + text)**: Intake Classification Agent, Vision Repair Auditor
* **Text generation**: Resolution Summarizer, Periodic Insights, District Briefing, Petition Drafter
* **RAG (retrieval-augmented)**: Citizen Q\&A Guide (uses live Firestore ticket counts as context)
* All calls wrapped with `AbortController` (10-second timeout) and rule-based fallback

### 2\. Firebase Authentication

* Domain-restricted: only `@tnega.org` and `@tn.gov.in` accepted for officer registration
* `onAuthStateChanged` as the sole session authority; `localStorage` used only as flash-prevention cache
* Auto-registration: valid officer emails are provisioned on first login with Firestore profile sync
* Guards the Triage HQ portal and all DVAC complaint records

### 3\. Cloud Firestore

* Real-time pub/sub architecture: all 7 agents fire on Firestore document writes — no polling
* `onSnapshot` listener powers the citizen notification bell (< 1 second delivery)
* Collections: `tickets`, `officers`, `notifications`, `agentLogs`, `corroborations`, `leaderboard`
* All reads/writes wrapped in `try/catch` for offline resilience
* Batch writes for mark-all-read notification operations

### 4\. Google Maps JavaScript API

* Wrapper: `@vis.gl/react-google-maps` (official Google-maintained React wrapper)
* Custom SVG severity markers (green / amber / red / violet lock for DVAC)
* Click-to-coordinate listener auto-fills GPS fields in the report form
* InfoWindow popups, hotspot heatmap overlay, map legend, fullscreen toggle

\---

## 📁 Project Structure

```
community-hero-igrs/
├── src/
│   ├── components/
│   │   ├── CivicMap.tsx          # Google Maps canvas + pin management
│   │   ├── AdminPortal.tsx       # Officer Triage HQ dashboard
│   │   ├── ImpactDashboard.tsx   # Recharts analytics + District Briefing
│   │   ├── DualLogin.tsx         # Citizen + Officer auth flows
│   │   ├── MyReports.tsx         # Citizen personal ticket tracker
│   │   ├── Leaderboard.tsx       # Gamification standings
│   │   ├── CitizenSupport.tsx    # RAG-powered Q\&A desk
│   │   ├── AgentActivity.tsx     # Live agent telemetry terminal
│   │   └── ResolutionCertificate.tsx  # Printable TN govt certificate
│   ├── lib/
│   │   ├── firebase.ts           # Firebase app + Firestore + Auth init
│   │   ├── gemini.ts             # Gemini API wrapper + AbortController timeout
│   │   ├── agents.ts             # All 7 agent implementations
│   │   └── db.ts                 # Firestore data access layer
│   ├── types.ts                  # TypeScript interfaces (Ticket, Officer, Notification)
│   └── App.tsx                   # Root router + tab navigation
├── server.ts                     # Express backend (dynamic PORT binding)
├── vite.config.ts
├── tailwind.config.ts
└── package.json
```

\---

## 🔐 Security Notes

* The `/api/admin/reset-seed` endpoint requires the header `x-seed-key: igrs-demo-2026` — returns `403` without it
* Firebase Auth domain restriction is enforced at the client validation layer AND Firestore security rules
* DVAC complaint records have double-gated access: Firebase Auth domain check + Firestore `department === 'DVAC'` rule
* Gemini API key is server-side only — never exposed in frontend bundles
* Google Maps API key is restricted to your deployment domain in Google Cloud Console

\---

## 🌱 Seed Data

The platform ships with **20 pre-seeded Tamil Nadu civic tickets** for demo purposes:

|District|Count|Includes|
|-|-|-|
|Chennai|7|Potholes (Anna Salai), Water leaks (Adyar), DVAC bribery complaint (Mylapore Taluk)|
|Coimbatore|5|Road damage (Avinashi Road), Water scarcity (RS Puram), Illegal dumping (Gandhipuram)|
|Trichy|5|Potholes (Srirangam Temple Road), Sewerage (Ariyamangalam), DVAC fund misappropriation (Lalgudi)|
|Madurai|3|Road cave-in (Mattuthavani), Water supply failure (Anna Nagar), Pothole (Meenakshi Temple Road)|

**Status distribution**: 5 Reported · 4 Validated · 4 In Progress · 7 Resolved

All 7 resolved tickets include pre-computed Gemini Vision verdicts and resolution certificate text.

Reset to clean demo state at any time:

```bash
curl -X POST \[your-url]/api/admin/reset-seed -H "x-seed-key: igrs-demo-2026"
```

\---

## 📜 License

MIT License — built for Vibe2Ship Hackathon 2026.

\---

<div align="center">
  <strong>Community Hero · IGRS · Vibe2Ship 2026 · Problem Statement 2</strong><br>
  Built with Gemini AI · Firebase · Google Maps · Cloud Firestore
</div>
READMEEOF

