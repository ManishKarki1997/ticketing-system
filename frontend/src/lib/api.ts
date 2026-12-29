const BASE_URL = import.meta.env.VITE_API_URL

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, init);
    if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(body?.message || `Request failed: ${res.status}`)
    }

    return res.json()
}