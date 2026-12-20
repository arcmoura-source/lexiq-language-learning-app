# Lexi — Interactive French Learning Platform

**Lexi** is a modular web application for learning languages—starting with **French (CEFR A1 → A2)**—that combines structured lessons, native-accent neural text-to-speech, flashcard vocabulary training, module assessments, and an AI conversation tutor. It solves the gap between static flashcard apps and real listening/speaking practice by pairing authentic `fr-FR` pronunciation with instant cloud progress synchronization.

**Live Demo:** https://lexiq-learn.web.app

---

## Screenshots

| Home & Learning Path | Lesson Player (Vocabulary & Audio) |
| :---: | :---: |
| ![Home & Learning Path](docs/screenshots/home.png) | ![Lesson Player](docs/screenshots/lesson.png) |

| Vocabulary & Flashcard Trainer | French AI Conversation Tutor |
| :---: | :---: |
| ![Vocabulary Library](docs/screenshots/vocabulary.png) | ![French AI Chat](docs/screenshots/chat.png) |

---

## Key Features

- **Structured Learning Path (A1 → A2):** 4 progressive modules (*Greetings & Basics*, *Café & Restaurant*, *City & Directions*, *Daily Routine & Plans*), each containing 3-stage lessons (**Vocabulary & Audio**, **Grammar Tip**, **Interactive Practice**).
- **Module Checkpoint Tests:** End-of-module assessments mixing listening comprehension, fill-in-the-blank, and multiple-choice questions with pass thresholds (70%), best-score tracking, and XP rewards.
- **Native French Neural Voice (`fr-FR`):** Powered by **Gemini TTS (`gemini-3.8-flash-tts`)** with explicit `fr-FR` language enforcement, Parisian French pronunciation styling, normal & slow (`0.7x`) playback, and in-memory audio caching, plus a voice selector inside **Settings**.
- **Vocabulary Review & Flashcard Trainer:** Searchable and filterable expression library with an interactive flashcard training mode to mark mastered expressions.
- **AI French Conversation Tutor:** Real-time French chat powered by **Gemini (`gemini-2.5-flash`)** with conversation starter prompts, optional Portuguese translations, gentle grammar feedback, and one-click audio playback on every AI reply.
- **Cloud Sync & Authentication:** **Firebase Authentication** (Email/Password + Google Sign-In with redirect fallback) and **Cloud Firestore** persistence for XP, daily streaks, completed lessons, module test scores, mastered words, and voice preferences—with automatic `localStorage` fallback.

---

## Tech Stack & Architecture

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **AI & Speech:** `@google/genai` SDK
  - `gemini-3.8-flash-tts` (Interactions API) for `fr-FR` speech synthesis and `/v1beta/voices` discovery
  - `gemini-2.5-flash` (`generateContent` with structured JSON output) for the French AI Tutor
- **Backend & Hosting:** Firebase Authentication, Cloud Firestore (`firestore.rules`), Firebase Hosting

### Component & Service Flow

- `src/App.tsx` orchestrates navigation (**Home**, **Vocabulary**, **French Chat**), active lesson/test players, and Firebase Auth state (`onAuthStateChanged` / `getRedirectResult`).
- `src/services/progressService.ts` merges local state (`localStorage`) with Firestore (`users/{uid}`) and enforces per-user read/write isolation via `firestore.rules`.
- `src/hooks/useSpeech.ts` + `src/services/geminiTtsService.ts` manage voice selection, `fr-FR` audio synthesis, and Blob URL caching, with silent fallback to Web Speech API if no Gemini key is present.
- `src/services/frenchChatService.ts` maintains conversation context and returns structured `{ frenchReply, portugueseTranslation, feedback }` responses.

---

## Setup & Running Locally

### 1. Prerequisites

- **Node.js** 20+ and **npm**
- A **Firebase** project (Authentication + Cloud Firestore enabled)
- A **Google AI Studio** API key (for Gemini TTS & French AI Chat)

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your own credentials:

```bash
cp .env.example .env
```

Example `.env.example`:

```env
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id

# Optional: Google AI Studio key for Gemini TTS & French AI Tutor
VITE_GEMINI_API_KEY=your_gemini_api_key
```

### 4. Run Development Server

```bash
npm run dev
```

### 5. Build & Deploy to Firebase Hosting

```bash
npm run build
npx -y firebase-tools@latest deploy
```
