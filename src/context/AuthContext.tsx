import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CurrencyCode, UserProfile } from '../types/finsmart';
import { FIELD_LIMITS } from '../types/finsmart';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    shopName: string;
  }) => Promise<void>;
  updateShopProfile: (updates: {
    displayName: string;
    shopName: string;
    currency: CurrencyCode;
    lowStockThresholdDefault: number;
    nearExpiryDays: number;
  }) => Promise<void>;
  markDemoSeeded: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const ensureProfile = useCallback(async (firebaseUser: User, customShopName?: string) => {
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      return;
    }
    const userPath = `users/${firebaseUser.uid}`;
    setProfileLoading(true);
    try {
      const ref = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      } else {
        const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Store Manager')
          .trim()
          .slice(0, FIELD_LIMITS.SHOP_NAME_MAX);
        const shopName = (customShopName || `${displayName}'s Market`)
          .trim()
          .slice(0, FIELD_LIMITS.SHOP_NAME_MAX);
        const email = (firebaseUser.email || 'manager@finsmart.app').slice(0, 160);

        const newProfile: UserProfile = {
          uid: firebaseUser.uid,
          displayName,
          email,
          shopName,
          currency: 'USD',
          lowStockThresholdDefault: 12,
          nearExpiryDays: 7,
          seededDemo: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(ref, newProfile);
        setProfile(newProfile);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser && firebaseUser.emailVerified) {
        void ensureProfile(firebaseUser);
      } else {
        setProfile(null);
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, [ensureProfile]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred.user) {
      await ensureProfile(cred.user);
    }
  }, [ensureProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!cred.user.emailVerified) {
      await sendEmailVerification(cred.user);
      await signOut(auth);
      throw new Error('Please verify your email address before signing in. A verification link has been sent.');
    }
    await ensureProfile(cred.user);
  }, [ensureProfile]);

  const registerWithEmail = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
      shopName: string;
    }) => {
      const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
      await updateProfile(cred.user, {
        displayName: params.displayName.trim().slice(0, FIELD_LIMITS.SHOP_NAME_MAX),
      });
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user);
        await signOut(auth);
        throw new Error(
          'Account created. Please check your inbox and verify your email address, then sign in.',
        );
      }
      await ensureProfile(cred.user, params.shopName);
    },
    [ensureProfile],
  );

  const updateShopProfile = useCallback(
    async (updates: {
      displayName: string;
      shopName: string;
      currency: CurrencyCode;
      lowStockThresholdDefault: number;
      nearExpiryDays: number;
    }) => {
      if (!user) throw new Error('Not authenticated');
      const userPath = `users/${user.uid}`;
      const payload = {
        displayName: updates.displayName.trim().slice(0, FIELD_LIMITS.SHOP_NAME_MAX) || 'Manager',
        shopName: updates.shopName.trim().slice(0, FIELD_LIMITS.SHOP_NAME_MAX) || 'FinSmart Market',
        currency: updates.currency,
        lowStockThresholdDefault: Math.max(0, Math.min(100000, Number(updates.lowStockThresholdDefault) || 0)),
        nearExpiryDays: Math.max(1, Math.min(365, Math.round(Number(updates.nearExpiryDays) || 7))),
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(db, 'users', user.uid), payload);
        setProfile((prev) => (prev ? { ...prev, ...payload } : prev));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [user],
  );

  const markDemoSeeded = useCallback(async () => {
    if (!user) return;
    const userPath = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        seededDemo: true,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) => (prev ? { ...prev, seededDemo: true } : prev));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }, [user]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        profileLoading,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        updateShopProfile,
        markDemoSeeded,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
