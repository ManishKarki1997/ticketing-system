import { formatUsd } from '@/lib/money';
import type { Ticket, Tier } from '@/types/types'
import React from 'react'

type Props = {
    tier: Tier;
    tickets: Ticket[]
}

function TicketTierSeats({ tier, tickets }: Props) {
    return (
        <div>
            <div className='flex items-center gap-4'>
                <h3 className='font-semibold text-lg'>{tier.name}</h3>
                <p className='font-mono text-primary font-semibold'>{formatUsd(tier.price_in_cents || 0)}</p>
            </div>

            <div className='mt-4'>

            </div>
        </div>
    )
}

export default TicketTierSeats