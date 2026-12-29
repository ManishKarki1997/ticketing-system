import { api } from '@/lib/api'
import type { EventCursor, EventsPage } from '@/types/types'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import React from 'react';
import { useInView } from "react-intersection-observer";
import Countdown from '../countdown';
import { formatDate } from '@/lib/date';
import { Link, useNavigate } from 'react-router';

const Loader = () => {
    return <div
        className='h-32 text-center border border-dashed py-4 px-4 rounded-lg'
    >
        <p className=' text-muted-foreground italic'>Loading...</p>
    </div>
}

function EventsList() {
    const navigate = useNavigate()
    const { ref: loadMoreContainerRef, inView } = useInView({
        threshold: 0,
    });

    const {
        data,
        isPending,
        error,
        fetchNextPage
    } = useInfiniteQuery({
        queryKey: ['events'],
        queryFn: ({ pageParam }) => api<EventsPage>(pageParam ? `/events?${new URLSearchParams(pageParam)}` : '/events'),
        initialPageParam: null as EventCursor | null,
        getNextPageParam: (lastPage) => lastPage.nextCursor
    })


    const events = data?.pages?.flatMap(page => page.data) ?? []
    const nextCursor = data?.pages?.at(-1)?.nextCursor

    const rowVirtualizer = useWindowVirtualizer({
        count: nextCursor ? events.length + 1 : events.length,
        estimateSize: () => 70,
        gap: 20
    })

    React.useEffect(() => {
        if (inView && nextCursor) {
            fetchNextPage()
        }
    }, [inView, nextCursor, fetchNextPage])

    return (
        <div
            className='w-full relative'
            style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
            }}
        >
            {
                isPending && Array.from({ length: 4 }).map((_, idx) => (
                    <Loader key={idx} />
                ))
            }
            {rowVirtualizer.getVirtualItems().map((virtualItem) => {
                const event = events[virtualItem.index]
                return event?.id ? (
                    <div
                        role="none"
                        className='absolute top-0 left-0 w-full z-1 cursor-pointer border border-border rounded-lg px-4 py-4'
                        key={virtualItem.key}
                        style={{
                            height: `${virtualItem.size}px`,
                            transform: `translateY(${virtualItem.start}px)`,
                        }}
                        onClick={e => {
                            // if we're just selecting something, don't trigger the navigation
                            if (window.getSelection()?.toString()) {
                                return
                            }

                            navigate(`/events/${event.id}`)
                        }}
                    >
                        <div className=' flex items-center justify-between'>
                            <h4 className='font-semibold'>{event?.name}</h4>

                            <div>
                                <p className='text-sm text-muted-foreground'>{formatDate(event.starts_at)}</p>
                                <Countdown to={event.starts_at} className='text-primary font-medium' />
                            </div>
                        </div>
                    </div>
                ) :
                    <div
                        key={virtualItem.key}
                        style={{
                            height: `${virtualItem.size}px`,
                            transform: `translateY(${virtualItem.start}px)`,
                        }}
                        className='h-32 text-center border border-dashed py-4 px-4 rounded-lg' ref={loadMoreContainerRef}>
                        <p className=' text-muted-foreground italic'>Loading...</p>
                    </div>
            })}

        </div>
    )
}

export default EventsList