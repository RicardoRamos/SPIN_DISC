import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBkSBCxJ-sZ2Q6wwSIG1vEU63BA4SL9cR0',
  authDomain: 'gen-lang-client-0632848350.firebaseapp.com',
  projectId: 'gen-lang-client-0632848350',
  storageBucket: 'gen-lang-client-0632848350.firebasestorage.app',
  messagingSenderId: '935555519340',
  appId: '1:935555519340:web:71955be7c8074c9b239949',
};

const app = initializeApp(firebaseConfig);

const FIRESTORE_DATABASE_ID =
  'ai-studio-discspinguiattic-80483776-e240-440e-b4cd-875219d67d9d';
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAP_ADMIN_EMAIL = 'ricardoramos021@gmail.com';

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
