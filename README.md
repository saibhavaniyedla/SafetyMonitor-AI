# SafetyMonitor-AI

## Project Overview

SafetyMonitor-AI is a full-stack web application for real-time and manual monitoring of Personal Protective Equipment (PPE) compliance and site safety. It uses AI-based image analysis to detect PPE (helmet, gloves, vest) and hazards, providing dashboards, logs, and analytics for site administrators.

**Key Features:**
- Real-time and manual scan of site images for PPE and hazard detection
- Dashboard with safety score, violation stats, and audit logs
- Visual overlays for detected/missing PPE in images
- User authentication and profile management
- Exportable daily scan reports
- Responsive, modern UI (React + Tailwind)
- Node.js/Express backend with MongoDB

## Project Structure

- `screens/` — Main React screens (Dashboard, Upload, Login, etc.)
- `components/` — Reusable UI components (charts, headers, etc.)
- `backend/` — Express backend, database, and AI model integration
- `types.ts` — Shared TypeScript types
- `geminiService.ts` — AI image analysis service
- `server.js` — Backend entry point
- `test-server.js` — Backend test runner
- `vite.config.ts` — Vite frontend config

## Getting Started

### Prerequisites
- Node.js (v16+ recommended)
- npm
- MongoDB (local or cloud)

### Installation
1. Clone the repository:
   ```sh
   git clone <repo-url>
   cd safetymonitor-ai
   ```
2. Install dependencies:
   ```sh
   npm install
   ```

### Running the Application

Run the local PPE detector and web app in separate terminals. The webcam is opened by the browser; frames are sent to the local Flask service, and inference stays on this laptop.

#### Terminal 1: Install Python dependencies and start the detector
In PowerShell, activate the existing environment and install the backend requirements:
```sh
& "$HOME\.venvs\safetymonitor-ai\Scripts\Activate.ps1"
python -m pip install -r backend\requirements.txt
python backend\detection_service.py
```
The detector loads `backend\yolo.pt` once at startup and listens on `http://127.0.0.1:5001`. Keep this terminal running.

#### Terminal 2: Start the Express backend
```sh
npm run start-backend
```
This runs the existing Express backend (default: http://localhost:3001), including authentication, scan APIs, MongoDB integration, and reports.

#### Terminal 3: Start the React frontend (Vite dev server)
```sh
npm run dev
```
Open the displayed Vite address (normally `http://localhost:3000`), sign in, and open Live Feed. Allow the browser to access the webcam. If the detector uses a different address, set `VITE_DETECTION_API_URL` to its `/detect` URL before starting Vite. The Flask service allows localhost Vite origins on ports 3000 and 5173.

### Usage
- Register or log in as an admin/user
- Upload images for manual scan or view live monitoring
- View results, analytics, and logs in the dashboard
- Export daily scan reports as JSON

## Scripts

- `npm run dev` — Start frontend (Vite)
- `npm run start-backend` — Start backend (Express)
- `npm run build` — Build frontend for production

## Technologies Used
- React, TypeScript, Tailwind CSS
- Node.js, Express, MongoDB
- Vite (frontend tooling)
- Google Gemini AI API (for image analysis)

## License
MIT
<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1EllOILsQXZL19ikhnq8AJb_TJN67MQ4X

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
