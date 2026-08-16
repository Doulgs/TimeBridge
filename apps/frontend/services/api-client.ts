const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:7077";

export async function apiClient(path: string, init?: RequestInit) {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", ...init?.headers },
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(data?.message ?? `A API respondeu com ${response.status}.`);
  }
  if (response.status === 204) return undefined;
  return response.json() as Promise<unknown>;
}
