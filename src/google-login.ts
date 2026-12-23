import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  Auth,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signOut,
} from 'firebase/auth';

/**
 * Android: native Google account picker, then authenticate the Firebase JS SDK
 * so that existing Firestore security rules and listeners use the same user.
 * Web: standard Firebase popup.
 */
export async function loginWithGoogle(auth: Auth): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    await signInWithPopup(auth, new GoogleAuthProvider());
    return;
  }

  const result = await FirebaseAuthentication.signInWithGoogle();
  const idToken = result.credential?.idToken;
  if (!idToken) {
    throw new Error('Google n’a pas retourné de jeton de connexion.');
  }
  const credential = GoogleAuthProvider.credential(idToken);
  await signInWithCredential(auth, credential);
}

export async function logoutGoogle(auth: Auth): Promise<void> {
  await signOut(auth);
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut();
  }
}
