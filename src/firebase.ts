import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { 
  getFirestore,
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager 
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const app = (() => {
  if (getApps().length > 0) return getApp();
  if (!firebaseConfig.apiKey) {
    console.warn('Firebase configuration is missing. Environment variables must be set.');
    return null;
  }
  try {
    return initializeApp(firebaseConfig);
  } catch (e) {
    console.error('Firebase initialization failed:', e);
    return null;
  }
})();

export const auth = app ? getAuth(app) : ({} as any);

let dbInstance;
if (app) {
  try {
    dbInstance = initializeFirestore(app, {
      localCache: persistentLocalCache({}),
    });
  } catch (e) {
    dbInstance = getFirestore(app);
  }
}

export const db = dbInstance || ({} as any);
export const storage = app ? getStorage(app) : ({} as any);
