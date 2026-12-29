import { api } from '@/lib/api'
import { useQuery } from '@tanstack/react-query'

type User = { id: string; name: string; email: string }

const STORAGE_KEY = 'saved_user'

async function getStableUser(): Promise<User> {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return JSON.parse(saved)

    const { data } = await api<{ data: User }>('/users/random')
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return data
}

export function useCurrentUser() {
    return useQuery({
        queryKey: ['current-user'],
        queryFn: getStableUser,
        staleTime: Infinity, // never refetch on its own
    })
}