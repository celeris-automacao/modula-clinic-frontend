import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert } from "react-native";
import { setAuthTokenGetter, setOnUnauthorized } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface AuthState {
  token: string | null;
  userId: string | null;
  role: string | null;
  selectedClinicId: number | null;
  selectedClinicName: string | null;
  isLoading: boolean;
  isSignedIn: boolean;
}

interface AuthContextType extends AuthState {
  signIn: (token: string, userId: string, role?: string, preserveClinic?: boolean) => Promise<void>;
  signOut: (showExpiredAlert?: boolean, preserveClinic?: boolean) => Promise<void>;
  signOutAll: () => Promise<void>;
  selectClinic: (clinicId: number, clinicName: string, newToken?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const TOKEN_KEY = "@clinic_auth_token";
const USER_ID_KEY = "@clinic_auth_user_id";
const ROLE_KEY = "@clinic_auth_role";
const CLINIC_ID_KEY = "@clinic_selected_clinic_id";
const CLINIC_NAME_KEY = "@clinic_selected_clinic_name";

// CONSENT IS INTENTIONALLY NOT STORED HERE.
//
// There is deliberately no CONSENT_KEY (or any local consent flag) in
// AsyncStorage or SecureStore. Persisting consent state locally would
// introduce two failure modes:
//
//   1. Stale-cache bypass after cache wipe: a patient who clears app data
//      re-authenticates, but a surviving local consent=true flag would let
//      them skip the LGPD gate entirely.
//   2. Silent bypass after server-side revocation: if the clinic revokes
//      consent server-side the client would never find out until the cached
//      flag expired or was explicitly invalidated.
//
// Instead, `checkAndGrantConsent()` in app/auth.tsx always fetches the
// current consent status from the API at login time. No local state to
// go stale, no edge-case to forget.

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({
    token: null,
    userId: null,
    role: null,
    selectedClinicId: null,
    selectedClinicName: null,
    isLoading: true,
    isSignedIn: false,
  });

  useEffect(() => {
    loadStoredAuth();
  }, []);

  async function loadStoredAuth() {
    try {
      const [token, userId, role, clinicIdStr, clinicName] = await Promise.all([
        AsyncStorage.getItem(TOKEN_KEY),
        AsyncStorage.getItem(USER_ID_KEY),
        AsyncStorage.getItem(ROLE_KEY),
        AsyncStorage.getItem(CLINIC_ID_KEY),
        AsyncStorage.getItem(CLINIC_NAME_KEY),
      ]);
      if (token && userId) {
        setAuthTokenGetter(() => token);
        setState({
          token,
          userId,
          role: role ?? "patient",
          selectedClinicId: clinicIdStr ? Number(clinicIdStr) : null,
          selectedClinicName: clinicName,
          isLoading: false,
          isSignedIn: true,
        });
      } else {
        setState((s) => ({ ...s, isLoading: false }));
      }
    } catch {
      setState((s) => ({ ...s, isLoading: false }));
    }
  }

  async function signIn(token: string, userId: string, role?: string, preserveClinic = false) {
    const resolvedRole = role ?? "patient";
    const storageOps: Promise<void>[] = [
      AsyncStorage.setItem(TOKEN_KEY, token),
      AsyncStorage.setItem(USER_ID_KEY, userId),
      AsyncStorage.setItem(ROLE_KEY, resolvedRole),
    ];
    if (!preserveClinic) {
      storageOps.push(AsyncStorage.removeItem(CLINIC_ID_KEY));
      storageOps.push(AsyncStorage.removeItem(CLINIC_NAME_KEY));
    }
    await Promise.all(storageOps);
    setAuthTokenGetter(() => token);
    setState((prev) => ({
      token,
      userId,
      role: resolvedRole,
      selectedClinicId: preserveClinic ? prev.selectedClinicId : null,
      selectedClinicName: preserveClinic ? prev.selectedClinicName : null,
      isLoading: false,
      isSignedIn: true,
    }));
  }

  async function selectClinic(clinicId: number, clinicName: string, newToken?: string) {
    const ops: Promise<void>[] = [
      AsyncStorage.setItem(CLINIC_ID_KEY, String(clinicId)),
      AsyncStorage.setItem(CLINIC_NAME_KEY, clinicName),
    ];
    if (newToken) {
      ops.push(AsyncStorage.setItem(TOKEN_KEY, newToken));
    }
    await Promise.all(ops);
    if (newToken) {
      setAuthTokenGetter(() => newToken);
    }
    setState((s) => ({
      ...s,
      token: newToken ?? s.token,
      selectedClinicId: clinicId,
      selectedClinicName: clinicName,
    }));
  }

  const signOut = useCallback(async (showExpiredAlert = false, preserveClinic = false) => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // best-effort — proceed with local sign-out regardless
    }

    const removes: Promise<void>[] = [
      AsyncStorage.removeItem(TOKEN_KEY),
      AsyncStorage.removeItem(USER_ID_KEY),
      AsyncStorage.removeItem(ROLE_KEY),
    ];
    if (!preserveClinic) {
      removes.push(AsyncStorage.removeItem(CLINIC_ID_KEY));
      removes.push(AsyncStorage.removeItem(CLINIC_NAME_KEY));
    }
    await Promise.all(removes);
    queryClient.clear();
    setAuthTokenGetter(null);
    setOnUnauthorized(null);
    setState((prev) => ({
      token: null,
      userId: null,
      role: null,
      selectedClinicId: preserveClinic ? prev.selectedClinicId : null,
      selectedClinicName: preserveClinic ? prev.selectedClinicName : null,
      isLoading: false,
      isSignedIn: false,
    }));
    if (showExpiredAlert) {
      Alert.alert(
        "Sessão expirada",
        "Sua sessão expirou. Faça login novamente para continuar.",
        [{ text: "OK" }]
      );
    }
  }, [queryClient]);

  const signOutAll = useCallback(async () => {
    const currentToken = state.token;
    try {
      await fetch("/api/auth/logout-all", {
        method: "POST",
        headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
      });
    } catch {
      // best-effort — proceed with local sign-out regardless
    }
    await signOut(false, false);
  }, [state.token, signOut]);

  useEffect(() => {
    setOnUnauthorized(() => { signOut(true, true); });
    return () => setOnUnauthorized(null);
  }, [signOut]);

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut, signOutAll, selectClinic }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
