HNG Stage 5 — React Native Starter

This is a deliberately minimal and incomplete chat application starter built with React Native (Expo).
Your task is not to rebuild it, but to improve and complete missing functionality while maintaining the existing structure.

🚀 Setup Instructions
pnpm install
cp .env.example .env

Fill in your Firebase configuration values inside .env:

EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=

Start the development server:

pnpm start

Then open the app on:

iOS Simulator
Android Emulator
Physical device via Expo Go
⚠️ Expo Go Compatibility (SDK 55)

Expo Go builds on app stores may not immediately support SDK 55.

Recommended options:

Android

Run pnpm start
Select “Open on Android”
This installs the latest compatible Expo Go build directly

iOS

Use the Expo Go TestFlight build (SDK 55 compatible)

Best option (recommended)

Use a Development Build to avoid Expo Go version mismatches entirely

Reference: https://github.com/expo/expo/issues/43699

🔥 Firebase Setup Guide
Create a project: https://console.firebase.google.com
Enable Email/Password Authentication
Authentication → Sign-in method → Email/Password → Enable
Create a Firestore Database
Production mode is acceptable
Add provided firestore.rules into Firestore Rules tab
Create a Storage Bucket (default configuration is fine)
Register a Web App under Project Settings → General
Copy config values into your .env file
🧩 Your Task — What’s Missing

This starter intentionally omits key production-ready features. Your job is to implement them without restructuring the entire app architecture.

Core Issues to Fix
❌ No loading states anywhere (no spinners or skeletons)
❌ Errors fail silently or crash the app (no user feedback)
❌ No empty state UI (blank screens for empty lists)
❌ Chat input does not respect keyboard behavior
❌ Messages do not auto-scroll to latest
❌ No authentication guard for protected routes (/chats is accessible when logged out)
❌ State logic is tightly coupled to screens (no custom hooks or state abstraction)
❌ Firestore listeners are directly embedded in useEffect
❌ No input validation for login or signup forms
❌ No error handling (try/catch) for Firebase operations
❌ Offline persistence is not enabled
❌ No user profile creation (users/{uid} document is never created)
❌ No ability to start a new conversation (feature must be implemented)
📌 Important Constraints
Do not rebuild the project architecture
Improve existing code incrementally
Avoid introducing unnecessary libraries
Focus on production readiness, UX, and stability
Keep changes modular and maintainable
📊 Evaluation Focus

You will be graded on:

App stability and error handling
UX completeness (loading, empty, keyboard handling)
Firebase integration correctness
Code organization improvements
Ability to extend features without breaking structure