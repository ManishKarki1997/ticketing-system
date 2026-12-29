import { useQueryClient } from '@tanstack/react-query'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import React from 'react'

function EventsList() {
    const queryClient = useQueryClient()

    const rowVirtualizer = useWindowVirtualizer({
        count: 10000,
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
            {rowVirtualizer.getVirtualItems().map((virtualItem) => (
                <div
                    className='absolute top-0 left-0 w-full z-1 cursor-pointer border border-border rounded-lg px-4 py-4'
                    key={virtualItem.key}
                    style={{
                        height: `${virtualItem.size}px`,
                        transform: `translateY(${virtualItem.start}px)`,
                    }}
                >
                    <div className=' flex items-center justify-between'>
                        <h4 className='font-semibold'>Event {virtualItem.index + 1}</h4>
                        <p className='text-primary'>17 days 23 hours</p>
                    </div>
                </div>
            ))}
        </div>
    )
}

export default EventsList