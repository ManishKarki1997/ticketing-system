import React from 'react'
import Header from './header'
import { Outlet } from 'react-router'

function Layout() {
    return (
        <div className='h-full flex flex-col min-h-svh'>
            <Header />

            <div className="p-6 bg-secondary h-full flex-1">
                <Outlet />
            </div>
        </div>
    )
}

export default Layout