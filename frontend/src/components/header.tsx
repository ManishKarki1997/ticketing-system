import React from 'react'
import { Link } from 'react-router'

function Header() {
    return (
        <header className='w-full px-6 py-4 sticky top-0 left-0 z-10 flex items-center justify-between gap-2 shadow bg-background'>
            <h2 className='text-primary font-medium text-lg'>Ticketer</h2>
            <nav className="flex gap-4">
                <Link to="/events">Events</Link>
            </nav>
        </header>
    )
}

export default Header