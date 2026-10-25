import { userFacingError } from '../utils/userFacingError';
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from './config';
import { syncUserToFirestore } from './firestoreService';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  authError: string | null;
  isConfigured: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    // Never simulate an authenticated user when Firebase is unavailable.
    // Protected APIs require a real Firebase ID token, so a demo user would create
    // a misleading half-signed-in state where the UI opens but every API fails.
    if (!isFirebaseConfigured || !auth) {
      setUser(null);
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      if (currentUser) {
        try {
          await syncUserToFirestore({
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
          });
        } catch (err) {
          console.warn('Sync to firestore non-critical error:', err);
        }
      }
    }, (error) => {
      setUser(null);
      setAuthError(userFacingError(error, 'Could not restore the Firebase session. Please sign in again.'));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setLoading(true);

    if (!isFirebaseConfigured || !auth) {
      const error = new Error('Firebase is not configured. Add the VITE_FIREBASE_* environment values before signing in.');
      setAuthError(error.message);
      setLoading(false);
      throw error;
    }

    try {
      const res = await signInWithPopup(auth, googleProvider);
      setUser(res.user);
      void syncUserToFirestore({
        uid: res.user.uid,
        email: res.user.email,
        displayName: res.user.displayName,
        photoURL: res.user.photoURL,
      }).catch((error) => console.warn('Profile sync is temporarily unavailable:', error));
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      // Friendly message translation
      if (err.code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing authentication.');
      } else if (err.code === 'auth/unauthorized-domain') {
        setAuthError(
          'This domain is not authorized for Google Sign-In yet. Add the current website hostname in Firebase Console → Authentication → Settings → Authorized domains, then retry.'
        );
      } else if (err.code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in request was superseded.');
      } else {
        setAuthError(userFacingError(err, 'Failed to authenticate with Google.'));
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setLoading(true);
    setAuthError(null);

    if (!isFirebaseConfigured || !auth) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      await firebaseSignOut(auth);
      setUser(null);
    } catch (err: any) {
      console.error('Sign-Out Error:', err);
      setAuthError(userFacingError(err, 'Failed to sign out.'));
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => setAuthError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        isConfigured: isFirebaseConfigured,
        signInWithGoogle,
        signOut,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
