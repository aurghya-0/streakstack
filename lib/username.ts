/**
 * GitHub usernames are 1-39 characters, alphanumeric, and may contain single
 * hyphens between alphanumeric characters.
 */
export const USERNAME_PATTERN =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export function normalizeUsernameInput(raw: string): string {
  return raw.trim().replace(/^@+/, '');
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username);
}
