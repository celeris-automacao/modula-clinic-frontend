import Constants, { ExecutionEnvironment } from "expo-constants";

export function supportsNativeNotifications(): boolean {
  return Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
}

export async function loadNativeNotifications() {
  if (!supportsNativeNotifications()) return null;
  return import("expo-notifications");
}
