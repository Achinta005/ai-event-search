import ProtectedRoute from "../components/ProtectedRoute";
import EventSearchPage from "../ai_event_search/EventSearchPage";

export default function Page() {
  return (
    <ProtectedRoute>
      <EventSearchPage />
    </ProtectedRoute>
  );
}
