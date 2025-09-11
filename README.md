# 🚌 Realtime Bus Ticketing System
link  : https://realtime-bus-ticketing-2.onrender.com
A full-stack realtime bus ticket booking system built with **Node.js, Express, React, Redis (Upstash), Supabase (Postgres), Socket.io, and SendGrid**.  
Deployed on **Render** with auto seat locking, live seat updates, email confirmations, and cron-job health checks.  
<img width="1458" height="867" alt="Screenshot 2025-09-12 at 12 52 26 AM" src="https://github.com/user-attachments/assets/ee75010c-ebc7-4b7c-9687-244ec22e9bdc" />

---

## ✨ Features

### 🔹 Core
- **Trips & Seats Management**  
  - Trips seeded in Supabase (Postgres).  
  - Seats stored in Redis for **super fast realtime access**.  

- **Realtime Seat Updates**  
  - Users see instantly when seats are **held** or **sold** via **Socket.io channels**.  
  - Prevents double-booking.  

- **Seat Holding System**  
  - Seats can be held for a few minutes (default 5 mins).  
  - Holds automatically expire if not purchased.  

- **Purchasing Flow**  
  - Only the user who held seats can purchase them.  
  - Seats marked as **sold** and stored in DB.  

### 🔹 Integrations
- **Redis Upstash** → Fast in-memory seat state management.  
- **Supabase Postgres** → Persistent storage for trips, seats, and bookings.  
- **SendGrid Email** → Automatic booking confirmation emails.  
- **Socket.io** → Live broadcasting of seat updates across clients.  

### 🔹 Deployment
- **Render** (Backend + Frontend)  
  - Backend: Express API + Socket.io server.  
  - Frontend: React (deployed separately).  

- **Cron-Job.org** → Keeps backend alive by pinging `/health` every 10 mins.  

---

## 🛠️ Tech Stack

- **Backend:** Node.js, Express, Socket.io  
- **Database:** Supabase (Postgres)  
- **Cache & Realtime Locking:** Redis (Upstash)  
- **Frontend:** React (with Vite / CRA)  
- **Email:** SendGrid  
- **Deployment:** Render  
- **Keep Alive:** Cron-job.org  

---

## ⚡ Backend (Express + Socket.io)

### API Endpoints
| Method | Endpoint     | Description |
|--------|-------------|-------------|
| GET    | `/health`   | Simple health check (used by cron job). |
| GET    | `/trips`    | Fetch all trips with seat availability. |
| GET    | `/seats`    | Fetch all seats for a given trip. |
| POST   | `/hold`     | Hold seats temporarily (prevent others booking). |
| POST   | `/purchase` | Finalize purchase & send confirmation email. |

### Realtime Events (Socket.io)
- `joinTrip(tripId)` → Subscribe to trip seat updates.  
- `seatUpdate` → Broadcasted when seat status changes (`available`, `held`, `sold`).  
- `leaveTrip(tripId)` → Unsubscribe.  

---

## ⚡ Frontend (React)

- **Trips List Page** → Shows all available trips.  
- **Seat Selection Page** → Realtime updates when other users hold/sell seats.  
- **Checkout Flow** →  
  1. Hold seats  
  2. Enter email  
  3. Confirm purchase  
  4. Receive confirmation email via SendGrid  

---

## ⚡ Redis (Upstash)

- Stores seats in a key format:  
- Each seat is a JSON object:  
`json
{
  "id": "seat_1A",
  "row": 1,
  "number": "A",
  "price": 100,
  "status": "available" | "held" | "sold",
  "holderId": "HLD-123abc",
  "holdExpiresAt": 1694450000000,
  "bookingId": "BKG-XYZ123"
}
⚡ Deployment
Backend (Render)

Connect repo to Render.

Add environment variables:

SUPABASE_URL

SUPABASE_KEY

REDIS_URL

SENDGRID_API_KEY

Set Start Command:

node server.js

Frontend (Render / Netlify / Vercel)

Build with:

npm run build


Deploy dist/ or build/ folder.

Set API base URL → your Render backend.

⚡ Keep Alive (Cron-job.org)

Render free tier apps sleep after 15 minutes of inactivity.
To prevent this:

Signup on cron-job.org
.

Add new job:

URL: https://your-backend.onrender.com/health

Schedule: every 10 minutes.

This keeps your backend always awake.

🚀 How to Run Locally
1️⃣ Backend
git clone https://github.com/your-username/realtime-bus-ticketing.git
cd realtime-bus-ticketing
npm install
npm run dev

2️⃣ Frontend
cd frontend
npm install
npm run dev


Visit 👉 http://localhost:3000 (React)
Backend runs 👉 http://localhost:4000

📌 Environment Variables
# Supabase
SUPABASE_URL=...
SUPABASE_KEY=...

# Redis Upstash
REDIS_URL=...

# SendGrid
SENDGRID_API_KEY=...

# App
PORT=4000
