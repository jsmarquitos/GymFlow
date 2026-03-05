
import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore, serverTimestamp as firestoreServerTimestamp } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAuth } from 'firebase/auth';

// Configuration provided by the user
export const firebaseConfig: FirebaseOptions = {
  apiKey: "AIzaSyCt2dJwjTiJCWSqnS-XYyF5BDcnZkbklhQ",
  authDomain: "gymflow-3iu92.firebaseapp.com",
  projectId: "gymflow-3iu92",
  storageBucket: "gymflow-3iu92.firebasestorage.app",
  messagingSenderId: "68202697621",
  appId: "1:68202697621:web:92ea9c7129d39f7bcb1c9c",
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
    console.log("[FirebaseConfig] Firebase successfully initialized with user credentials.");
  } catch (error) {
      console.error("[FirebaseConfig] CRITICAL ERROR: Firebase initialization failed.", error);
      isFirebaseConfigured = false;
  }
}

export { app, db, storage, auth, serverTimestamp };
