import { api } from '@/lib/api'
import type { EventCursor, EventsPage } from '@/types/types'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useWindowVirtualizer } from '@tanstack/react-virtual'

function EventsList() {

    const {
        data,
        isPending,
        error
    } = useInfiniteQuery({
        queryKey: ['events'],
        queryFn: () => api<EventsPage>('/events'),
        initialPageParam: null as EventCursor | null,
        getNextPageParam: (lastPage) => lastPage.nextCursor
    })


    const events = data?.pages?.flatMap(page => page.data) ?? []
    const hasNextPage = data?.pages?.at(-1)?.nextCursor

    const rowVirtualizer = useWindowVirtualizer({
        count: events.length,
        estimateSize: () => 60,
        gap: 20
    })



    return (
        <div
            className='w-full relative'
            style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
            }}
        >
            {rowVirtualizer.getVirtualItems().map((virtualItem) => {
                const event = events[virtualItem.index]
                return (
                    <div
                        className='absolute top-0 left-0 w-full z-1 cursor-pointer border border-border rounded-lg px-4 py-4'
                        key={virtualItem.key}
                        style={{
                            height: `${virtualItem.size}px`,
                            transform: `translateY(${virtualItem.start}px)`,
                        }}
                    >
                        <div className=' flex items-center justify-between'>
                            <h4 className='font-semibold'>{event?.name}</h4>
                            <p className='text-primary'>17 days 23 hours</p>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

export default EventsList