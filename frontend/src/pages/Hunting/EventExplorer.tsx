import { useState } from "react";
import { PageHeader } from "@/components/ui-custom/PageHeader";
import { useEventsList } from "@/hooks/useEvents";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { Button } from "@/components/ui/button";

import { EventFilters } from "./EventFilters";
import { EventsTable } from "./EventsTable";
import { EventDetailDrawer } from "./EventDetailDrawer";
import type { SecurityEventResponse } from "@/api/events";

export function EventExplorer() {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("");
  const [eventType, setEventType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  
  const [selectedEvent, setSelectedEvent] = useState<SecurityEventResponse | null>(null);

  const { data, isLoading, isError, refetch } = useEventsList({
    page,
    page_size: pageSize,
    search: search || undefined,
    severity: severity || undefined,
    event_type: eventType || undefined,
    date_from: dateFrom ? new Date(dateFrom).toISOString() : undefined,
    date_to: dateTo ? new Date(dateTo).toISOString() : undefined,
  });

  const clearFilters = () => {
    setSearch("");
    setSeverity("");
    setEventType("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12 relative">
      <PageHeader 
        title="Event Explorer" 
        description="Search, filter, and investigate all ingested security events." 
      />

      <EventFilters
        search={search}
        setSearch={(val) => { setSearch(val); setPage(1); }}
        severity={severity}
        setSeverity={(val) => { setSeverity(val); setPage(1); }}
        eventType={eventType}
        setEventType={(val) => { setEventType(val); setPage(1); }}
        dateFrom={dateFrom}
        setDateFrom={(val) => { setDateFrom(val); setPage(1); }}
        dateTo={dateTo}
        setDateTo={(val) => { setDateTo(val); setPage(1); }}
      />

      {isLoading ? (
        <LoadingSkeleton type="table" />
      ) : isError ? (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-destructive text-center">
          <p className="mb-4">Failed to load security events. Please check your backend connection.</p>
          <Button variant="outline" onClick={() => refetch()}>Retry Connection</Button>
        </div>
      ) : (
        <EventsTable 
          events={data?.events || []} 
          page={data?.page || 1} 
          totalPages={data?.total_pages || 1}
          setPage={setPage}
          onEventClick={(evt) => setSelectedEvent(evt)}
          onClearFilters={clearFilters}
        />
      )}

      <EventDetailDrawer
        event={selectedEvent} 
        open={!!selectedEvent} 
        onOpenChange={(open) => !open && setSelectedEvent(null)} 
      />
    </div>
  );
}
