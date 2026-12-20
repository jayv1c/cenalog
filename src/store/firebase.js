import { initializeApp } from "firebase/app";
import * as authSdk from "firebase/auth";
import * as dbSdk from "firebase/firestore";

const config = {
  apiKey: "AIzaSyCdYHiv-Lqe9Fs2flG6-K34mONv1c9Fej4",
  authDomain: "cenalog-e8ea9.firebaseapp.com",
  projectId: "cenalog-e8ea9",
  storageBucket: "cenalog-e8ea9.firebasestorage.app",
  messagingSenderId: "604095944127",
  appId: "1:604095944127:web:2c7af6a3a7cd51956abd0a",
};

let services;
export function getCloud() {
  if (!services) {
    const app = initializeApp(config);
    services = { auth: authSdk.getAuth(app), db: dbSdk.getFirestore(app), authSdk, dbSdk };
  }
  return Promise.resolve(services);
}
