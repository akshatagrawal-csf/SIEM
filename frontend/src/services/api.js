import axios from 'axios';
import * as mockData from '../data/mockData';
import { getToken } from '../auth/AuthContext';

const rawBase = (import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;
const apiClient = axios.create({ 
  baseURL: API_BASE, 
  timeout: 5000,
  headers: {
    'Content-Type': 'application/json',
  }
});

// ── Axios Request Interceptor: Automatic Bearer Token Injection ─────────────
// Reads the current JWT from the centralized auth module on every outgoing request.
// This avoids coupling the API layer to React component lifecycle.
apiClient.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Axios Response Interceptor: 401 Token Expiry Handling ───────────────────
// When the backend returns 401 (expired or invalid token), clear the stored
// credentials so the frontend can redirect to login. The actual redirect is
// handled by the AuthProvider/protected route layer — this interceptor only
// performs storage cleanup to prevent stale tokens from being reused.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear sessionStorage and notify AuthContext to execute logout & redirect
      sessionStorage.removeItem('siem_auth_token');
      sessionStorage.removeItem('siem_auth_user');
      window.dispatchEvent(new Event('siem:auth-expired'));
    }
    return Promise.reject(error);
  }
);

export const api = {
  // ==================== EVENTS ====================
  /**
   * Fetch security events with optional filtering
   * Endpoint: GET /api/events
   */
  getEvents: async (filters = {}) => {
    try {
      const res = await apiClient.get('/events', { params: filters });
      const data = Array.isArray(res.data) ? res.data : (res.data?.events || []);
      if (data && data.length > 0) return data;
    } catch (e) {
      console.warn("Backend API offline or unreachable, using fallback event dataset:", e?.message);
    }
    return mockData.mockEvents;
  },

  /**
   * Fetch aggregate event statistics
   * Endpoint: GET /api/events/stats
   */
  getEventStats: async () => {
    try {
      const res = await apiClient.get('/events/stats');
      if (res.data) return res.data;
    } catch (e) {
      console.warn("Backend event stats API offline, using calculation fallback:", e?.message);
    }
    const events = mockData.mockEvents;
    return {
      total_events: events.length,
      by_severity: events.reduce((acc, curr) => { acc[curr.severity] = (acc[curr.severity] || 0) + 1; return acc; }, {}),
      by_type: events.reduce((acc, curr) => { acc[curr.event_type] = (acc[curr.event_type] || 0) + 1; return acc; }, {}),
      high_risk_count: events.filter(e => e.risk_score > 70).length
    };
  },

  /**
   * Ingest a new security event into the pipeline
   * Endpoint: POST /api/events
   */
  ingestEvent: async (eventData) => {
    try {
      const res = await apiClient.post('/events', eventData);
      return res.data;
    } catch (e) {
      console.error("Failed to ingest event to backend:", e?.response?.data || e?.message);
      throw e;
    }
  },

  // ==================== THREATS & TOP PORTS ====================
  /**
   * Fetch threat distribution metrics and IP threat vectors
   * Endpoint: GET /api/threats
   */
  getThreats: async () => {
    try {
      const res = await apiClient.get('/threats');
      if (res.data) return res.data;
    } catch (e) {
      console.warn("Backend threat API offline, using fallback dataset:", e?.message);
    }
    return {
      bySeverity: mockData.getThreatsBySeverity(),
      byType: mockData.getThreatsByType(),
      topIPs: mockData.getTopAttackingIPs(),
      timeline: mockData.getTimelineData()
    };
  },

  /**
   * Fetch top targeted network ports statistics
   * Endpoint: GET /api/threats/top-ports
   */
  getTopPorts: async () => {
    try {
      const res = await apiClient.get('/threats/top-ports');
      if (res.data && Array.isArray(res.data)) return res.data;
    } catch (e) {
      console.warn("Backend top-ports API offline, using fallback dataset:", e?.message);
    }
    return [
      { port: 80, count: 145, service: "HTTP" },
      { port: 443, count: 120, service: "HTTPS" },
      { port: 22, count: 98, service: "SSH" },
      { port: 3389, count: 64, service: "RDP" },
      { port: 53, count: 42, service: "DNS" },
      { port: 445, count: 35, service: "SMB" }
    ];
  },

  // ==================== ATTACK CHAINS & CORRELATION ====================
  /**
   * Fetch correlated multi-stage attack chains
   * Endpoint: GET /api/attack-chains
   */
  getAttackChains: async () => {
    try {
      const res = await apiClient.get('/attack-chains');
      if (res.data && res.data.chains && res.data.chains.length > 0) return res.data;
    } catch (e) {
      console.warn("Backend attack-chains API offline, using fallback dataset:", e?.message);
    }
    return { chains: mockData.mockAttackChains };
  },

  /**
   * Update lifecycle status of an attack chain
   * Endpoint: PATCH /api/attack-chains/{chainId}/status
   */
  updateAttackChainStatus: async (chainId, status) => {
    try {
      const res = await apiClient.patch(`/attack-chains/${chainId}/status`, { status });
      return res.data;
    } catch (e) {
      console.error(`Failed to update status for attack chain ${chainId}:`, e?.response?.data || e?.message);
      throw e;
    }
  },

  /**
   * Trigger automated attack chain correlation engine
   * Endpoint: POST /api/attack-chains/correlate
   */
  correlateAttackChains: async () => {
    try {
      const res = await apiClient.post('/attack-chains/correlate');
      return res.data;
    } catch (e) {
      console.error("Failed to run attack chain correlation:", e?.response?.data || e?.message);
      throw e;
    }
  },

  // ==================== COMPLIANCE ====================
  /**
   * Fetch compliance framework violations
   * Endpoint: GET /api/compliance/violations
   */
  getComplianceViolations: async () => {
    try {
      const res = await apiClient.get('/compliance/violations');
      const summaryRes = await apiClient.get('/compliance/summary').catch(() => null);
      if (res.data) {
        return {
          violations: Array.isArray(res.data) ? res.data : (res.data?.violations || []),
          summary: summaryRes?.data || mockData.getComplianceSummary()
        };
      }
    } catch (e) {
      console.warn("Backend compliance API offline, using fallback dataset:", e?.message);
    }
    return { violations: mockData.mockComplianceViolations, summary: mockData.getComplianceSummary() };
  },

  /**
   * Fetch summary statistics of compliance violations
   * Endpoint: GET /api/compliance/summary
   */
  getComplianceSummary: async () => {
    try {
      const res = await apiClient.get('/compliance/summary');
      if (res.data) return res.data;
    } catch (e) {
      console.warn("Backend compliance summary API offline, using fallback dataset:", e?.message);
    }
    return mockData.getComplianceSummary();
  },

  /**
   * Update resolution status of a compliance violation
   * Endpoint: PATCH /api/compliance/violations/{violationId}
   */
  updateComplianceViolationStatus: async (violationId, status) => {
    try {
      const res = await apiClient.patch(`/compliance/violations/${violationId}`, { status });
      return res.data;
    } catch (e) {
      console.error(`Failed to update compliance violation ${violationId}:`, e?.response?.data || e?.message);
      throw e;
    }
  },

  /**
   * Trigger compliance rules evaluation across events
   * Endpoint: POST /api/compliance/evaluate
   */
  evaluateCompliance: async (eventsPayload = []) => {
    try {
      const res = await apiClient.post('/compliance/evaluate', eventsPayload);
      return res.data;
    } catch (e) {
      console.error("Failed to evaluate compliance:", e?.response?.data || e?.message);
      throw e;
    }
  },

  // ==================== RECOMMENDATIONS ====================
  /**
   * Fetch incident response action recommendations
   * Endpoint: GET /api/recommendations
   */
  getRecommendations: async () => {
    try {
      const res = await apiClient.get('/recommendations');
      if (res.data) {
        const list = Array.isArray(res.data) ? res.data : (res.data?.recommendations || []);
        if (list.length > 0) return { recommendations: list };
      }
    } catch (e) {
      console.warn("Backend recommendations API offline, using fallback dataset:", e?.message);
    }
    return { recommendations: mockData.mockRecommendations };
  },

  /**
   * Update incident recommendation workflow status
   * Endpoint: PATCH /api/recommendations/{recommendationId}
   */
  updateRecommendationStatus: async (recommendationId, status) => {
    try {
      const res = await apiClient.patch(`/recommendations/${recommendationId}`, { status });
      return res.data;
    } catch (e) {
      console.error(`Failed to update recommendation ${recommendationId}:`, e?.response?.data || e?.message);
      throw e;
    }
  },

  // ==================== RISK SCORES & SUMMARY ====================
  /**
   * Fetch high-risk security events and risk distributions
   * Endpoint: GET /api/risk-scores
   */
  getRiskScores: async () => {
    try {
      const res = await apiClient.get('/risk-scores');
      if (res.data) return res.data;
    } catch (e) {
      console.warn("Backend risk-scores API offline, using fallback dataset:", e?.message);
    }
    return { scores: mockData.mockEvents.filter(e => e.risk_score > 30) };
  },

  /**
   * Fetch overall risk posture summary and gauge data
   * Endpoint: GET /api/risk-scores/summary
   */
  getRiskSummary: async () => {
    try {
      const res = await apiClient.get('/risk-scores/summary');
      if (res.data) return res.data;
    } catch (e) {
      console.warn("Backend risk summary API offline, using fallback data:", e?.message);
    }
    return {
      average_risk_score: 68.4,
      risk_level: "High Risk",
      total_events_evaluated: mockData.mockEvents.length,
      critical_event_count: mockData.mockEvents.filter(e => e.severity === 'Critical').length,
      high_risk_event_count: mockData.mockEvents.filter(e => e.risk_score >= 70).length
    };
  },

  // ==================== ML PERFORMANCE & CONFUSION MATRIX ====================
  /**
   * Fetch accuracy/precision metrics for trained ML models
   * Endpoint: GET /api/ml/performance
   */
  getMLPerformance: async () => {
    try {
      const res = await apiClient.get('/ml/performance');
      if (res.data && res.data.models) return res.data;
    } catch (e) {
      console.warn("Backend ML API offline, using fallback dataset:", e?.message);
    }
    return mockData.mockMLPerformance;
  },

  /**
   * Fetch live 2x2 confusion matrix counts for ML models
   * Endpoint: GET /api/ml/confusion-matrix
   */
  getMLConfusionMatrix: async () => {
    try {
      const res = await apiClient.get('/ml/confusion-matrix');
      if (res.data) return res.data;
    } catch (e) {
      console.warn("Backend ML confusion matrix API offline, using fallback data:", e?.message);
    }
    return {
      matrix: [
        [450, 25],
        [15, 510]
      ],
      labels: ["Benign", "Malicious"],
      accuracy: 0.96,
      precision: 0.953,
      recall: 0.971,
      f1_score: 0.962
    };
  }
};
