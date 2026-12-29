import type { Tier } from '@/types/types'
import React from 'react'

function TicketTierSeats({ tier }: { tier: Pick<Tier, 'name' | 'price_in_cents' | 'id'> }) {
    return (
        <div>{tier.name}</div>
    )
}

export default TicketTierSeats