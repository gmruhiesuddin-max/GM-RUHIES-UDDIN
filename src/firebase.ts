import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');

const VAULT_DOC_ID = 'pongu_shared_vault_v1';

export async function loadVaultFromFirestore<T>(fallbackState: T): Promise<T> {
  try {
    const ref = doc(db, 'pongs_vaults', VAULT_DOC_ID);
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.payload) {
      return snap.data().payload as T;
    }
    // If not exists, initialize with fallback
    await setDoc(ref, { payload: fallbackState, updatedAt: new Date().toISOString() }, { merge: true });
    return fallbackState;
  } catch (err) {
    console.error('Error loading vault from Firestore:', err);
    return fallbackState;
  }
}

export async function saveVaultToFirestore(payload: any): Promise<void> {
  try {
    const ref = doc(db, 'pongs_vaults', VAULT_DOC_ID);
    await setDoc(ref, {
      payload,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.error('Error saving vault to Firestore:', err);
  }
}

export function subscribeVaultFromFirestore(onUpdate: (payload: any) => void) {
  try {
    const ref = doc(db, 'pongs_vaults', VAULT_DOC_ID);
    return onSnapshot(ref, (snap) => {
      if (snap.exists() && snap.data()?.payload) {
        onUpdate(snap.data().payload);
      }
    });
  } catch (err) {
    console.error('Error subscribing to Firestore vault:', err);
    return () => {};
  }
}
