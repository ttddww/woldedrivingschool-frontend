const TOKEN_KEY = "wolde-token";

const base =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
  "";


// TOKEN MANAGEMENT
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

// API ERROR HANDLING
export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

// API REQUEST FUNCTION
export async function api<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);

  // Set JSON content type when appropriate.
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  // Automatically attach saved JWT token.
  const token = getToken();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  // Send request to backend.
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers,
  });

  // Parse response.
  const data = await res.json().catch(() => ({}));

  // Handle errors.
  if (!res.ok) {
    throw new ApiError(
      data.error || data.message || "Request failed.",
      res.status,
      data.details,
    );
  }

  return data as T;
}
