import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getMessaging, getToken, onMessage } from "firebase/messaging";
import { setPersistence, browserLocalPersistence } from "firebase/auth";

// Validation Check for Environment Variables
const requiredEnvVars = [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_APP_ID'
];

const missingVars = requiredEnvVars.filter(key => !import.meta.env[key]);

if (missingVars.length > 0) {
    console.error(`FIREBASE CONFIGURATION ERROR: Missing environment variables: ${missingVars.join(', ')}. Please ensure these are set in your .env file or deployment dashboard (e.g., Netlify).`);
}

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "missing",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "missing",
    databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || "missing",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "missing",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "missing",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "missing",
    appId: import.meta.env.VITE_FIREBASE_APP_ID || "missing",
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || ""
};

let app;
let database;
let auth;
let googleProvider;
let messaging;

try {
    app = initializeApp(firebaseConfig);
    database = getDatabase(app);
    auth = getAuth(app);
    if (auth) {
        setPersistence(auth, browserLocalPersistence)
            .catch((error) => console.error("Auth persistence error:", error));
    }
    googleProvider = new GoogleAuthProvider();
    messaging = getMessaging(app);
} catch (error) {
    console.error("FIREBASE INITIALIZATION FAILURE:", error);
    // Provide dummy objects or handle nulls in components
}

export { database, auth, googleProvider, messaging };

export const requestForToken = () => {
    if (!messaging) return Promise.resolve(null);
    return getToken(messaging, { vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY })
        .then((currentToken) => {
            if (currentToken) {
                console.log('FCM Token:', currentToken);
                // Here we could store this token in the DB for backend dispatching
            } else {
                console.log('No registration token available. Request permission to generate one.');
            }
        })
        .catch((err) => {
            console.log('An error occurred while retrieving token. ', err);
        });
};

export const onMessageListener = () =>
    new Promise((resolve) => {
        if (!messaging) return;
        onMessage(messaging, (payload) => {
            resolve(payload);
        });
    });
