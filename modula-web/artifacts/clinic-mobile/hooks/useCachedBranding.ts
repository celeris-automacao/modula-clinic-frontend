import { useState, useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useGetClinicBranding, getGetClinicBrandingQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";

/**
 * Neutral fallback name taken from app.json (expo.name). This is a static
 * build-time value and is intentionally generic — it bridges the gap while
 * the branding API loads so the UI never shows an empty string.
 */
const APP_JSON_NAME: string = Constants.expoConfig?.name ?? "";

/**
 * The cache key is namespaced by the platform's own build-time app name
 * (app.json `expo.name`). This name only changes when the platform itself
 * goes through a rebrand, so any device that updates to a rebranded build
 * automatically stops reading the previous brand's cached entry on its very
 * next launch — no manual cache-key bump needed per rebrand, and no waiting
 * out STALE_MS. The `_v4` suffix tracks the CacheEntry shape version:
 *   v1 → initial (clinicName, logoUrl, updatedAt only)
 *   v2 → added five sobre-link URL fields (privacyPolicyUrl … deletionRequestUrl)
 *         as optional — existing v1 entries silently lacked them
 *   v3 → bumped to force-evict v2 entries that were cached before the URL fields
 *         were populated, so cold starts no longer fall back to platform defaults
 *         when the clinic has configured custom links
 *   v4 → added server-side `version` (monotonic integer) for forced cache
 *         invalidation when the clinic clears a legal link field
 */
const CACHE_KEY = `clinic_branding_v4_${slugify(APP_JSON_NAME)}`;
const STALE_MS = 60 * 60 * 1000;

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface BrandingData {
  clinicName: string;
  logoUrl: string | null;
  updatedAt: string;
  version: number;
  privacyPolicyUrl?: string | null;
  termsUrl?: string | null;
  copyrightUrl?: string | null;
  contactUrl?: string | null;
  deletionRequestUrl?: string | null;
}

interface CacheEntry {
  data: BrandingData;
  cachedAt: number;
}

type StorageState = "loading" | CacheEntry | null;

export interface CachedBrandingResult {
  clinicName: string;
  logoUrl: string | null;
  isLoading: boolean;
  branding: BrandingData | null;
}

/**
 * Clears the AsyncStorage branding cache. Call this on login so the next
 * mount always fetches fresh data and picks up any clinic name/logo changes
 * made since the patient last opened the app.
 */
export async function clearBrandingCache(): Promise<void> {
  await AsyncStorage.removeItem(CACHE_KEY).catch(() => {});
}

function brandingChanged(cached: BrandingData, fresh: BrandingData): boolean {
  return cached.updatedAt !== fresh.updatedAt;
}

/**
 * Returns true when the server has bumped its monotonic version counter since
 * the cache was written. This forces an immediate miss regardless of STALE_MS,
 * so cleared legal-link fields reach the device on the next network round-trip
 * rather than waiting out the full staleness window.
 */
function versionMismatch(cached: BrandingData, fresh: BrandingData): boolean {
  return cached.version !== fresh.version;
}

export function useCachedBranding(): CachedBrandingResult {
  const [storageState, setStorageState] = useState<StorageState>("loading");
  const queryClient = useQueryClient();
  const { selectedClinicId } = useAuth();
  const brandingParams = selectedClinicId != null ? { clinicId: selectedClinicId } : undefined;

  useEffect(() => {
    AsyncStorage.getItem(CACHE_KEY)
      .then((raw) => {
        if (raw) {
          const entry = JSON.parse(raw) as CacheEntry;
          setStorageState(entry);
        } else {
          setStorageState(null);
        }
      })
      .catch(() => setStorageState(null));
  }, []);

  const { data: fresh } = useGetClinicBranding(brandingParams);

  useEffect(() => {
    if (!fresh) return;
    const freshData: BrandingData = {
      clinicName: fresh.clinicName,
      logoUrl: fresh.logoUrl ?? null,
      updatedAt: fresh.updatedAt,
      version: fresh.version,
      privacyPolicyUrl: fresh.privacyPolicyUrl ?? null,
      termsUrl: fresh.termsUrl ?? null,
      copyrightUrl: fresh.copyrightUrl ?? null,
      contactUrl: fresh.contactUrl ?? null,
      deletionRequestUrl: fresh.deletionRequestUrl ?? null,
    };
    setStorageState((prev) => {
      const prevData = prev !== "loading" && prev !== null ? prev.data : null;
      if (prevData && !brandingChanged(prevData, freshData)) {
        return prev;
      }
      const entry: CacheEntry = { data: freshData, cachedAt: Date.now() };
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(entry)).catch(() => {});
      return entry;
    });
  }, [fresh]);

  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextState === "active"
      ) {
        void queryClient.invalidateQueries({
          queryKey: getGetClinicBrandingQueryKey(brandingParams),
        });
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, [queryClient, brandingParams]);

  if (storageState === "loading") {
    // Show the neutral app.json name while AsyncStorage and the API are both
    // still in-flight, so the UI never renders an empty string.
    return { clinicName: APP_JSON_NAME, logoUrl: null, isLoading: true, branding: null };
  }

  if (!storageState) {
    if (fresh) {
      const freshData: BrandingData = {
        clinicName: fresh.clinicName,
        logoUrl: fresh.logoUrl ?? null,
        updatedAt: fresh.updatedAt,
        version: fresh.version,
        privacyPolicyUrl: fresh.privacyPolicyUrl ?? null,
        termsUrl: fresh.termsUrl ?? null,
        copyrightUrl: fresh.copyrightUrl ?? null,
        contactUrl: fresh.contactUrl ?? null,
        deletionRequestUrl: fresh.deletionRequestUrl ?? null,
      };
      return { clinicName: fresh.clinicName, logoUrl: fresh.logoUrl ?? null, isLoading: false, branding: freshData };
    }
    // No cache and no API response yet — show neutral fallback.
    return { clinicName: APP_JSON_NAME, logoUrl: null, isLoading: true, branding: null };
  }

  const ageMs = Date.now() - storageState.cachedAt;
  const isStale = ageMs > STALE_MS;

  // Force-miss when the server has incremented its branding version counter —
  // this catches cleared legal-link fields before STALE_MS would expire.
  const forceMiss = fresh != null && versionMismatch(storageState.data, {
    clinicName: fresh.clinicName,
    logoUrl: fresh.logoUrl ?? null,
    updatedAt: fresh.updatedAt,
    version: fresh.version,
  });

  if ((isStale || forceMiss) && !fresh) {
    // Cache is stale (or force-missed) and the API hasn't responded — show neutral fallback.
    return { clinicName: APP_JSON_NAME, logoUrl: null, isLoading: true, branding: null };
  }

  // If we have a version mismatch and fresh data, skip the cache entirely.
  const effective = (forceMiss && fresh) ? fresh : (fresh ?? storageState.data);
  const effectiveData: BrandingData = {
    clinicName: effective.clinicName,
    logoUrl: effective.logoUrl ?? null,
    updatedAt: effective.updatedAt,
    version: (effective as BrandingData).version ?? (fresh?.version ?? 1),
    privacyPolicyUrl: (effective as BrandingData).privacyPolicyUrl ?? null,
    termsUrl: (effective as BrandingData).termsUrl ?? null,
    copyrightUrl: (effective as BrandingData).copyrightUrl ?? null,
    contactUrl: (effective as BrandingData).contactUrl ?? null,
    deletionRequestUrl: (effective as BrandingData).deletionRequestUrl ?? null,
  };
  return {
    clinicName: effectiveData.clinicName,
    logoUrl: effectiveData.logoUrl ?? null,
    isLoading: false,
    branding: effectiveData,
  };
}
