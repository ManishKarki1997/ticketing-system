import { Button } from '@/components/ui/button'
import React from 'react'
import { Link } from 'react-router'

function Home() {
    return (
        <div className='h-32'>
            <div className='text-center max-w-sm mx-auto space-y-4'>
                <h2 className='font-semibold text2xl'>Ticketing App</h2>
                <p>A ticketing app demo</p>
                <Link to="/events">
                    <Button>
                        View Events
                    </Button>
                </Link>
            </div>
        </div>
    )
}

export default Home