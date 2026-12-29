import EventsList from "@/components/events/events-list"
import { Input } from "@/components/ui/input"

function EventsListPage() {
    return (
        <div>
            <div className="flex items-center gap-2 flex-wrap mb-6 sticky top-14 left-0 w-full bg-background z-2 py-4">
                <Input placeholder="Search Events" className="max-w-sm" />
            </div>
            <EventsList />
        </div>
    )
}

export default EventsListPage