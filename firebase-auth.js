
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyD2WieZTFJcRheVm6All76iLn0vOQ7Yq5g",
  authDomain: "storylab-1b37e.firebaseapp.com",
  projectId: "storylab-1b37e",
  storageBucket: "storylab-1b37e.firebasestorage.app",
  messagingSenderId: "78671997097",
  appId: "1:78671997097:web:aa99dd77a5beccb17da1b8"
};

const STORYLAB_API = "https://storylab-api.pasquet-gregory.workers.dev";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

async function initializeAuth() {
  try {
    await setPersistence(auth, browserLocalPersistence);

    onAuthStateChanged(auth, user => {
      window.dispatchEvent(
        new CustomEvent("storylab-auth-state", {
          detail: {
            authenticated: !!user,
            email: user?.email || null
          }
        })
      );
    });

    await auth.authStateReady();

    console.log(
      "Storylab : état final",
      auth.currentUser?.email || "Non connecté"
    );

  } catch (error) {
    console.error("Initialisation Firebase impossible :", error);

    window.dispatchEvent(
      new CustomEvent("storylab-auth-error", {
        detail: error.message
      })
    );
  }
}

async function signIn() {
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

async function signOutUser() {
  await signOut(auth);
}

async function checkApiAuth() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Connexion Google requise.");
  }

  const token = await user.getIdToken(true);

  const response = await fetch(
    `${STORYLAB_API}/auth-check`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Authentification refusée.");
  }

    const profileResponse = await fetch(
    `${STORYLAB_API}/user-profile`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  const profile = await profileResponse.json();

  if (!profileResponse.ok) {
    throw new Error(profile.message || "Profil utilisateur indisponible.");
  }

  return { ...result, profile };
}

window.storylabAuth = {
  signIn,
  signOut: signOutUser,
  checkApiAuth,
  getCurrentUser: () => auth.currentUser
};

initializeAuth().catch(error => {
  console.error("Initialisation Firebase impossible :", error);
});
