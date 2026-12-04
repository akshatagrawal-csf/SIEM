import { api } from "./axios";

export const fetchAlertStats = async () => {
  const response = await api.get("/api/alerts/stats");
  return response.data;
};

export const fetchEventStats = async () => {
  const response = await api.get("/api/events/stats");
  return response.data;
};

export const fetchRuleStats = async () => {
  // Backend /api/rules uses page & page_size pagination parameters
  const response = await api.get("/api/rules?page=1&page_size=1");
  return response.data; // { rules: [], total: number, ... }
};

export const fetchRiskScore = async () => {
  try {
    const response = await api.get("/api/risk-scores/summary");
    return response.data;
  } catch (error) {
    // Graceful fallback matching RiskScoreSummaryResponse
    return {
      average_risk_score: 0.0,
      max_risk_score: 0.0,
      high_risk_count: 0,
      total_scored_events: 0,
    };
  }
};

export const fetchRecentAlerts = async (limit = 5) => {
  const response = await api.get(`/api/alerts?page=1&page_size=${limit}`);
  return response.data; // { alerts: [], total: number, ... }
};

export const fetchLiveEvents = async (limit = 10) => {
  const response = await api.get(`/api/events?page=1&page_size=${limit}`);
  return response.data; // Expected { items: [], total: number }
};
