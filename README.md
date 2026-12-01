# iclinic_front

> **Aplicativo somente MOBILE (Android e iOS). Não é uma versão web.**
> Execute com `flutter run -d <android|ios|emulador>`. Não use `-d chrome` / `-d web-server`.
> A versão web da clínica (verde) é o `clinic-web` do repositório `modula-platform`.

A new Flutter project.

## Getting Started

This project is a starting point for a Flutter application.

A few resources to get you started if this is your first Flutter project:

- [Lab: Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Cookbook: Useful Flutter samples](https://docs.flutter.dev/cookbook)

## API integration 🛠
The app now includes a lightweight network layer powered by `dio`.

### Providers & models
- `ClinicalApi` wraps the REST calls.
- `ClinicalRepository` is an abstract interface; a real HTTP
  implementation (and a mocked one) live under `lib/src/shared`.
- Models for `TaskModel`, `RecordModel` and `ClaimModel` were added.
- Riverpod providers are available in
  `lib/src/shared/providers/clinical_providers.dart`.

### Environment
The Supabase project URL and anonymous key are required for authentication.
Provide them at build time; when either is missing, the app shows a
configuration message instead of a blank page:

```bash
flutter run --dart-define=SUPABASE_URL=https://your-project.supabase.co --dart-define=SUPABASE_ANON_KEY=your-anon-key
```

You can also override the API base URL at build time:

```bash
flutter run --dart-define=BASE_URL=https://your.backend.com/v1
```

Headers such as `x-tenant-id`, `x-user-id` and `x-role` are stored in a
simple `authProvider` and are applied automatically to every request.

### Endpoints covered
The following endpoints from the Postman collection are now reachable:

- `POST /records` – create a new weight record
- `GET /records/me` – fetch current user's records
- `GET /tasks/today` – list tasks
- `POST /tasks/{id}/complete` – mark a task completed
- `GET /dashboard/recent-claims` – doctor dashboard claims

The UI has a "Missões de Hoje" screen (accessible via the Arena icon) as
an example consumer of the tasks API, and the weight registration sheet
now sends data to the backend.

(Feel free to expand the screens or providers as the backend contract evolves.)

## Web deployment

See [the Flutter Web cache and update policy](docs/WEB_DEPLOY_CACHE_POLICY.md)
for release steps and required origin/CDN headers. The workspace does not
define its production hosting provider.

## Future professional compensation

The [initial functional specification and conceptual model](docs/PROFESSIONAL_COMPENSATION_SPEC.md)
is deliberately documentation-only; no compensation calculation or payment
flow is implemented.

For help getting started with Flutter development, view the
[online documentation](https://docs.flutter.dev/), which offers tutorials,
samples, guidance on mobile development, and a full API reference.
