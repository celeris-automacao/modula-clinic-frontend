export * from "./generated/api";
export * from "./generated/api.schemas";
export {
  ApiError,
  customFetch,
  setBaseUrl,
  getAuthToken,
  setAuthTokenGetter,
  setOnUnauthorized,
} from "./custom-fetch";
export type { AuthTokenGetter } from "./custom-fetch";
