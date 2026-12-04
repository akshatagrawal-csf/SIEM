import { api } from "./axios";

export interface MaliciousPortIndicator {
  port: number;
  description: string;
}

export interface ThreatIntelSummaryResponse {
  high_risk_countries: string[];
  malicious_ports: MaliciousPortIndicator[];
  common_services_count: number;
  source_type: string;
  external_feeds_configured: string[];
  external_feed_verified: boolean;
  tenant_observed_telemetry: {
    org_id: number;
    high_risk_country_events: number;
    malicious_port_events: number;
    distinct_threat_source_ips: number;
  };
}

export interface ThreatIntelIndicatorResult {
  indicator_type: "ip" | "port" | "country" | string;
  matched_value: string;
  matched: boolean;
  scope?: string;
  service?: string;
  description: string;
  risk_classification: string;
  source_type: string;
  external_feed_verified: boolean;
  tenant_observations?: {
    observed_events: number;
    observed_alerts: number;
  };
}

export interface ThreatIntelLookupResponse {
  indicators: ThreatIntelIndicatorResult[];
  source_type: string;
  external_feed_verified: boolean;
}

export interface EventEnrichmentResponse {
  event_id: number;
  source_ip: string;
  destination_port?: number | null;
  country?: string | null;
  matched_indicators: ThreatIntelIndicatorResult[];
  indicator_count: number;
  highest_risk_classification: string;
  source_type: string;
  external_feed_verified: boolean;
}

export interface ThreatIntelLookupParams {
  ip?: string;
  port?: number;
  country?: string;
}

export const fetchThreatIntelSummary = async (): Promise<ThreatIntelSummaryResponse> => {
  const response = await api.get<ThreatIntelSummaryResponse>("/api/threats/intel/summary");
  return response.data;
};

export const lookupThreatIntel = async (
  params: ThreatIntelLookupParams
): Promise<ThreatIntelLookupResponse> => {
  const query = new URLSearchParams();
  if (params.ip?.trim()) query.append("ip", params.ip.trim());
  if (params.port !== undefined) query.append("port", String(params.port));
  if (params.country?.trim()) query.append("country", params.country.trim().toUpperCase());

  const response = await api.get<ThreatIntelLookupResponse>(
    `/api/threats/intel/lookup?${query.toString()}`
  );
  return response.data;
};

export const enrichEventIntel = async (eventId: number): Promise<EventEnrichmentResponse> => {
  const response = await api.get<EventEnrichmentResponse>(
    `/api/threats/intel/enrich/${eventId}`
  );
  return response.data;
};
