import React from 'react'
import { useParams } from 'react-router'

function EventDetail() {
    const { eventId } = useParams()

    return (
        <div>EventDetail {eventId}</div>
    )
}

export default EventDetail