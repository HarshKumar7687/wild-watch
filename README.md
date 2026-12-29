# WildWatch — Wildlife Sanctuary & Zoo Monitoring System

Full-stack **MERN (pure ES6+ JavaScript — zero TypeScript)** wildlife monitoring, browser-side night thermal vision, daily feeding checklist, and GPS-routed emergency aid dispatch console.

## Tech Stack
- **Backend:** Node.js, Express, MongoDB + Mongoose (`2dsphere` geospatial indexes), Socket.io, JWT + `bcryptjs`, Helmet, CORS, Morgan
- **Frontend:** React (Vite), React Router DOM, Tailwind CSS, Lucide React, Leaflet + `react-leaflet` (CartoDB Dark Matter / Positron + offline topo fallback grid), Socket.io Client, Axios

## Quick Start

1. **Ensure MongoDB is running locally** on `mongodb://127.0.0.1:27017/wildwatch` (or update `server/.env`).
2. **Install dependencies:**
   ```bash
   npm run install:all
   ```
3. **Seed realistic sanctuary data (idempotent):**
   ```bash
   npm run seed
   ```
4. **Start backend & frontend together:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000`

## Demo Credentials (One-Click Chips on Login Screen)
| Role | Email | Password |
|---|---|---|
| Admin / Owner | `admin@wildwatch.local` | `Admin@123` |
| Aid Team Alpha (North) | `alpha@wildwatch.local` | `Team@123` |
| Aid Team Bravo (East) | `bravo@wildwatch.local` | `Team@123` |
| Aid Team Charlie (South) | `charlie@wildwatch.local` | `Team@123` |

## Optional Local Video Feeds
Drop `.mp4` or `.webm` files into `client/public/videos/`, then attach them in **Fleet Manager**. Videos play through the exact same HTML5 Canvas **Thermal Mode** shader pipeline (`Ironbow`, `White-Hot`, `Black-Hot`) with zero CORS issues.
