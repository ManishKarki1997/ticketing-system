import { STATUS_COLORS } from '@/constants/constants'
import type { Ticket } from '@/types/types'
import { cn } from 'cn'
import React from 'react'

type Props = {
    ticket: Ticket
}

function TicketSeat({ ticket }: Props) {
    return (
        <div
            className={cn(
                'border border-border rounded-lg px-1 py-1 h-10 w-10 cursor-pointer flex items-center justify-center hover:shadow-lg',
                STATUS_COLORS[ticket.ticket_status]
            )}>
            <p className='text-sm font-mono font-medium text-white'>
                {ticket.ticket_label.split("-")[1]}
            </p>
        </div>
    )
}

export default TicketSeat