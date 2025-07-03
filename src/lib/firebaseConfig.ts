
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

const requiredConfigKeys: (keyof FirebaseOptions)[] = ['apiKey', 'authDomain', 'projectId'];

export let isFirebaseConfigured = requiredConfigKeys.every(key => !!firebaseConfig[key as keyof FirebaseOptions]);

let app = null;
let db = null;
let storage = null;
let auth = null;
let serverTimestamp = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    db = getFirestore(app);
    storage = getStorage(app);
    auth = getAuth(app);
    serverTimestamp = firestoreServerTimestamp;
    console.log("[FirebaseConfig] Firebase successfully initialized.");
  } catch (error) {
      console.error("[FirebaseConfig] CRITICAL ERROR: Firebase initialization failed despite keys being present. Check your key values.", error);
      isFirebaseConfigured = false;
  }
} else {
  // Log a warning only in the browser for the developer to see.
  if (typeof window !== 'undefined') {
    const missingKeys = requiredConfigKeys.filter(key => !firebaseConfig[key as keyof FirebaseOptions]);
    const missingEnvVars = missingKeys.map(k => `NEXT_PUBLIC_FIREBASE_${k.replace(/([A-Z])/g, '_$1').toUpperCase()}`);
    
    console.warn(`
      **************************************************************
      [GymFlow] FIREBASE NOT CONFIGURED
      The application will run in a limited, offline mode.
      Please add the following variables to your .env file:
      - ${missingEnvVars.join('\n- ')}
      You can find these values in your Firebase project settings.
      **************************************************************
    `);
  }
}

export { app, db, storage, auth, serverTimestamp };
