
import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore, serverTimestamp as firestoreServerTimestamp } from 'firebase/firestore'; // Import serverTimestamp
import { getStorage } from 'firebase/storage';
import { getAuth } from 'firebase/auth';

export const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const requiredConfigKeys: (keyof FirebaseOptions)[] = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
let missingKeys = false;
requiredConfigKeys.forEach(key => {
  if (!firebaseConfig[key]) {
    console.error(`[FirebaseConfig] ERROR: Missing Firebase config key in .env: NEXT_PUBLIC_FIREBASE_${key.toUpperCase()}`);
    missingKeys = true;
  }
});

if (!missingKeys) {
  console.log("[FirebaseConfig] All required Firebase config keys are present. Config being used:", firebaseConfig);
} else {
  console.error("[FirebaseConfig] CRITICAL: One or more Firebase configuration keys are missing. Firebase will not initialize correctly. Please check your .env file.");
}

let app;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

const db = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);
const serverTimestamp = firestoreServerTimestamp; // Export serverTimestamp

export { app, db, storage, auth, serverTimestamp, firebaseConfig };
