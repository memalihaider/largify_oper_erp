import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCpmbxG0_fUBY1DtPFsOJIJz7-WkanPRuo",
  authDomain: "operlargifyerp.firebaseapp.com",
  projectId: "operlargifyerp",
  storageBucket: "operlargifyerp.firebasestorage.app",
  messagingSenderId: "438595263053",
  appId: "1:438595263053:web:ee0135181e08903a77da04",
  measurementId: "G-H32MFGPGCE",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app);
const auth = getAuth(app);

export { app, db, auth };
