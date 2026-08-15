const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:7077";

export async function apiClient(path: string, init?: RequestInit) {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { Accept: "application/json", ...init?.headers },
  });

  if (!response.ok) throw new Error(`A API respondeu com ${response.status}.`);
  return response.json() as Promise<unknown>;
}
