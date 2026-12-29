import { useCurrentUser } from '@/hooks/use-current-user'

function Header() {

    const { data: user } = useCurrentUser()

    return (
        <header className='w-full px-6 py-4 sticky top-0 left-0 z-10 flex items-center justify-between gap-2 shadow bg-background'>
            <h2 className='text-primary font-medium text-lg'>Ticketer</h2>
            <nav className="flex items-center gap-4">

                <div className='flex items-center gap-2'>
                    <p className='font-medium'>{user?.name}</p>
                    <img
                        alt="Avatar"
                        className='h-8 w-8 rounded-full'
                        src={`https://api.dicebear.com/11.x/shadows/svg?seed=${user?.id}`}
                    />
                </div>
            </nav>
        </header>
    )
}

export default Header