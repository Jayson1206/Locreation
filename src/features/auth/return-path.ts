export function safeReturnPath(path: string | null): string {
  if (!path || !/^\/author(?:\/|$)/.test(path) || /[\\\\?#%]/.test(path))
    return "/author";
  const parsed = new URL(path, "https://internal.invalid");
  return parsed.pathname === path ? path : "/author";
}
