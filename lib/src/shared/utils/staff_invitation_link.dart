String? staffInvitationTokenFromUri(Uri uri) {
  const prefix = 'invite/';
  final fragment = uri.fragment;
  if (!fragment.startsWith(prefix)) return null;

  final token = fragment.substring(prefix.length).trim();
  return token.isEmpty ? null : token;
}
