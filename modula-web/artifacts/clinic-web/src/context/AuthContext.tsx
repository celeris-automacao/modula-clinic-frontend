import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setAuthTokenGetter, setOnUnauthorized } from "@workspace/api-client-react";

interface AuthState {
  token: string | null;
  userId: number | null;
  clinicId: number | null;
  clinicName: string | null;
  isLoading: boolean;
  isSignedIn: boolean;
}

interface AuthContextType extends AuthState {
  signIn: (token: string, userId: number) => void;
  setClinic: (clinicId: number, clinicName: string, scopedToken: string) => void;
  signOut: (reason?: "expired") => void;
  signOutAll: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const TOKEN_KEY = "clinic_web_token";
const USER_ID_KEY = "clinic_web_user_id";
const CLINIC_ID_KEY = "clinic_web_clinic_id";
const CLINIC_NAME_KEY = "clinic_web_clinic_name";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({
    token: null,
    userId: null,
    clinicId: null,
    clinicName: null,
    isLoading: true,
    isSignedIn: false,
  });

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const userIdStr = localStorage.getItem(USER_ID_KEY);
    const userId = userIdStr ? Number(userIdStr) : null;
    const clinicIdStr = localStorage.getItem(CLINIC_ID_KEY);
    const clinicId = clinicIdStr ? Number(clinicIdStr) : null;
    const clinicName = localStorage.getItem(CLINIC_NAME_KEY);
    if (token && userId) {
      setAuthTokenGetter(() => token);
      setState({ token, userId, clinicId, clinicName, isLoading: false, isSignedIn: true });
    } else {
      setState((s) => ({ ...s, isLoading: false }));
    }
  }, []);

  const signIn = useCallback((token: string, userId: number) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_ID_KEY, String(userId));
    localStorage.removeItem(CLINIC_ID_KEY);
    localStorage.removeItem(CLINIC_NAME_KEY);
    setAuthTokenGetter(() => token);
    setState({ token, userId, clinicId: null, clinicName: null, isLoading: false, isSignedIn: true });
  }, []);

  const setClinic = useCallback((clinicId: number, clinicName: string, scopedToken: string) => {
    localStorage.setItem(TOKEN_KEY, scopedToken);
    localStorage.setItem(CLINIC_ID_KEY, String(clinicId));
    localStorage.setItem(CLINIC_NAME_KEY, clinicName);
    setAuthTokenGetter(() => scopedToken);
    setState((s) => ({
      ...s,
      token: scopedToken,
      clinicId,
      clinicName,
    }));
  }, []);

  const clearLocalSession = useCallback((reason?: "expired") => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_ID_KEY);
    localStorage.removeItem(CLINIC_ID_KEY);
    localStorage.removeItem(CLINIC_NAME_KEY);
    if (reason === "expired") {
      sessionStorage.setItem("session_expired", "1");
    }
    setAuthTokenGetter(null);
    setOnUnauthorized(null);
    queryClient.clear();
    setState({ token: null, userId: null, clinicId: null, clinicName: null, isLoading: false, isSignedIn: false });
  }, [queryClient]);

  const signOut = useCallback((reason?: "expired") => {
    const currentToken = localStorage.getItem(TOKEN_KEY);
    if (currentToken) {
      fetch("/api/auth/logout-all", {
        method: "POST",
        headers: { Authorization: `Bearer ${currentToken}` },
      }).catch(() => {
        // best-effort — proceed with local sign-out regardless
      });
    }
    clearLocalSession(reason);
  }, [clearLocalSession]);

  const signOutAll = useCallback(async () => {
    const currentToken = localStorage.getItem(TOKEN_KEY);
    try {
      await fetch("/api/auth/logout-all", {
        method: "POST",
        headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
      });
    } catch {
      // best-effort — proceed with local sign-out regardless
    }
    clearLocalSession();
  }, [clearLocalSession]);

  useEffect(() => {
    setOnUnauthorized(() => signOut("expired"));
    return () => setOnUnauthorized(null);
  }, [signOut]);

  return (
    <AuthContext.Provider value={{ ...state, signIn, setClinic, signOut, signOutAll }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
