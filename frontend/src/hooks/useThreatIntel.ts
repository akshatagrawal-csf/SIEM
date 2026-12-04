import { useQuery } from "@tanstack/react-query";
import {
  fetchThreatIntelSummary,
  lookupThreatIntel,
  enrichEventIntel,
  type ThreatIntelLookupParams,
} from "@/api/threatIntel";

export const useThreatIntelSummary = () => {
  return useQuery({
    queryKey: ["threatIntel", "summary"],
    queryFn: fetchThreatIntelSummary,
    refetchInterval: 30000,
  });
};

export const useThreatIntelLookup = (params: ThreatIntelLookupParams | null) => {
  const hasParam = Boolean(
    params && (params.ip?.trim() || params.port !== undefined || params.country?.trim())
  );
  return useQuery({
    queryKey: ["threatIntel", "lookup", params],
    queryFn: () => lookupThreatIntel(params!),
    enabled: hasParam,
    retry: false,
  });
};

export const useEventEnrichment = (eventId: number | null) => {
  return useQuery({
    queryKey: ["threatIntel", "enrich", eventId],
    queryFn: () => enrichEventIntel(eventId!),
    enabled: eventId !== null && eventId > 0,
    retry: false,
  });
};
