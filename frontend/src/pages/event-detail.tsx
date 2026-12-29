import Countdown from '@/components/countdown'
import TicketTierSeats from '@/components/tickets/ticket-tier-seats'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/date'
import type { EventDetail } from '@/types/types'
import { useQuery } from '@tanstack/react-query'
import React from 'react'
import { Link, useParams } from 'react-router'

const TIERS = ['VIP', 'Front Row', 'GA'] // fixed, problem statement

function EventDetailPage() {
    const { eventId } = useParams()
    const {
        data,
        isPending,
        error
    } = useQuery({
        queryKey: ['events', { eventId }],
        queryFn: () => api<EventDetail>(`/events/${eventId}`)
    })

    const {
        data: eventTicketsData,
        isPending: isPendingEventTickets,
        error: eventTicketSeError
    } = useQuery({
        queryKey: ['events', { eventId }, 'tickets'],
        queryFn: () => api<EventDetail>(`/events/${eventId}/tickets`),
        enabled: !!data?.data
    })

    const eventTickets = eventTicketsData?.data || []

    const ticketsByTier = React.useMemo(
        () => Object.groupBy(eventTicketsData?.data ?? [], (t) => t.tier_id),
        [eventTicketsData]
    )

    console.log("eventTickets", eventTickets)
    console.log("eventTiticketsByTierckets", ticketsByTier)

    if (isPending) {
        return <div>
            <p>Loading event...</p>
        </div>
    }

    if (error) {
        return <div className="mx-auto mt-16 max-w-md space-y-3 rounded-lg border border-red-400 border-dashed p-8 text-center">
            <h3 className="text-lg font-semibold text-red-500">Couldn't load this event</h3>
            <p className="text-sm text-muted-foreground">{error.message}</p>
            <Link to="/events" className="inline-block text-sm text-primary underline underline-offset-4">
                Back to events
            </Link>
        </div>
    }

    const event = data.data

    return (
        <div>
            <div className="w-full flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h3 className='text-lg font-semibold'>{event?.name}</h3>
                    <p className='text-sm text-muted-foreground font-medium'>{formatDate(event.starts_at)}</p>
                    <p className='text-muted-foreground'>{event?.description}</p>
                </div>
                <div className="">
                    <p>{event?.venue_name}</p>
                    <Countdown to={event.starts_at} className='text-primary' />
                </div>
            </div>

            <div className='mt-8'>
                {event.tiers.map((tier) => (
                    <TicketTierSeats
                        key={tier.id}
                        tier={tier}
                        tickets={ticketsByTier[tier.id] ?? []}
                    />
                ))}
            </div>
        </div>
    )
}

export default EventDetailPage