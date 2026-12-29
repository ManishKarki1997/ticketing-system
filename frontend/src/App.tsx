import { Button } from "@/components/ui/button"
import { Route, Routes } from "react-router"
import Layout from "./components/layout"
import Home from "./pages/home"
import EventsListPage from "./pages/events-list"
import EventDetail from "./pages/event-detail"
import BookingPayment from "./pages/booking-payment"

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="events" element={<EventsListPage />} />
        <Route path="events/:eventId" element={<EventDetail />} />
        <Route path="bookings/:bookingId" element={<BookingPayment />} />
        <Route path="*" element={<h1>Not found</h1>} />
      </Route>
    </Routes>
  )
}

export default App
