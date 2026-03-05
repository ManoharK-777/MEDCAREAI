# MediCare AI - Smart Medicine Reminder 💊🤖

MediCare AI is a next-generation, intelligent medicine tracking and reminder single-page application (SPA). Designed with a stunning "Midnight Aurora" glassmorphism UI, the app goes beyond basic alarms by integrating advanced AI to understand complex prescriptions, prevent harmful drug interactions, and intelligently reschedule missed doses. 

MediCare is built for two distinct roles:
1. **Consumer**: The patient taking the medicine.
2. **Mentee (Caregiver)**: A family member or caregiver who monitors the consumer's adherence in real-time.

## ✨ Key Features

### 🧠 Smart AI Integration
- **Prescription Analysis**: Type or paste any messy doctor's note (e.g., "take half a pill of metoprolol after dinner"). The Gemini AI agent will parse the exact medicine, dosage, frequency, and time automatically.
- **Smart Rescheduling**: If a user misses a dose, the AI calculates a safe makeup time based on the drug's half-life and frequency, or it advises skipping the dose to prevent accidental overdose.
- **Interaction Checking**: When adding multiple medications, the AI scans for dangerous drug-drug interactions and warns the user.
- **Interactive Chat Assistant**: A floating, context-aware AI chat agent is available 24/7 to answer questions about the user's specific medicine list (e.g., "Can I take Lisinopril with grapefruit juice?").

### 🔔 Bilingual Real-Time Notifications & Alarms
- **Full-Screen Intelligent Alarms**: At the exact minute a dose is due, a full-screen, ringing alarm takes over the screen.
- **Bilingual Voice Announcements**: The Web Speech API announces the medicine name and dosage audibly in both **Telugu** and **English**.
- **Cross-Device Alerts**: If a Consumer misses 3 doses in a row, a Critical Alert is fired directly to the connected Mentee's dashboard.

### 🔗 Real-Time Caregiver Pairing (Firebase)
- **Secure 6-Digit Pairing**: Consumers can generate a 6-digit code. Mentees enter this code on their device to instantly link dashboards.
- **Persistent Personal Databases**: Even without a caregiver, every user's medicine list, history, and adherence statistics are saved securely to their personal Firebase Realtime Database node (`users/{username}/medicines`). You can log out safely without losing data.
- **Live Sync**: When a Consumer marks a pill as "Taken", the Caregiver's adherence graph updates instantly across the internet.

### 🎨 Midnight Aurora UI
A stunning, high-performance interface built with Tailwind CSS:
- Floating glassmorphism cards (`backdrop-blur-xl`, `bg-white/5`).
- Fluid `framer-motion` page transitions, hover states, and dynamic status badges.
- Custom stylized scrollbars and glowing gradient text.

## 🛠️ Technology Stack

- **Frontend Framework**: React (Vite)
- **Styling**: Tailwind CSS (with custom utility classes and animations)
- **Animations**: Framer Motion
- **State Management**: Zustand (with local storage persistence)
- **Database & Auth**: Firebase Realtime Database & Firebase Auth
- **AI Brain**: Google Gemini API (`@google/generative-ai`)
- **Routing**: React Router DOM (`v6`)
- **Icons**: Lucide React

## 🚀 Getting Started (Local Development)

### Prerequisites
- Node.js (v18+ recommended)
- A Firebase project with Realtime Database enabled
- A Google Gemini API Key

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/medicare-ai.git
   cd medicare-ai
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure Environment Variables:
   Create a `.env` file in the root directory and add your API keys:
   ```env
   VITE_GEMINI_API_KEY=your_gemini_api_key_here
   ```
   *(Note: Firebase config is currently initialized directly in `src/lib/firebase.js`)*

4. Start the development server:
   ```bash
   npm run dev
   ```

5. Build for production:
   ```bash
   npm run build
   ```

## 🌍 Deployment

MediCare AI is optimized for deployment on Netlify or Vercel. 
- A `public/_redirects` file is included to ensure React Router SPA fallback works perfectly on Netlify.
- To deploy, simply run `npm run build` and publish the `dist` folder.
