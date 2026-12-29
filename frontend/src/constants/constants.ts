import type { Ticket } from "@/types/types";

export const STATUS_COLORS: Record<Ticket["ticket_status"], string> = {
    available: "bg-green-500",
    reserved: "bg-yellow-400",
    booked: "bg-muted",
}