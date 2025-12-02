import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
}

const missingKeys = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key)

if (missingKeys.length) {
  throw new Error(
    `Finner ikke følgende Firebase miljøvariabler: ${missingKeys.join(
      ', ',
    )}. Sjekk .env-filen din.`,
  )
}

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
auth.useDeviceLanguage()

export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export const allowedGoogleDomain = import.meta.env.VITE_ALLOWED_GOOGLE_DOMAIN || ''
if (allowedGoogleDomain) {
  googleProvider.setCustomParameters({ hd: allowedGoogleDomain })
}

export const db = getFirestore(app)
