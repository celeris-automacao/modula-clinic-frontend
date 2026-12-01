// Endpoints and configuration that the frontend will use to talk with the backend.
// We keep this in a single file so it's easy to override via --dart-define or other
// build-time mechanism later when the real API is available.

class ApiConstants {
  // Base URL for all calls. During development we can point this at a mock server
  // or a local tunnel. The value here is only a placeholder.
  static const String baseUrl = String.fromEnvironment(
    'BASE_URL',
    defaultValue: 'http://localhost:3000/v1',
  );
}
