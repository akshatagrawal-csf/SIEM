import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/axios";
import { useAuthStore } from "@/store/useAuthStore";

export type WebSocketConnectionState = "connected" | "reconnecting" | "disconnected";

export interface StreamSecurityEvent {
  id?: number;
  _streamKey: string;
  is_synthetic?: boolean;
  event_stream_type?: "live_event" | "historical_replay" | "synthetic_demo" | string;
  timestamp?: string;
  source_ip: string;
  destination_ip?: string;
  username?: string;
  event_type: string;
  severity?: string;
  label?: string;
  risk_score?: number;
  protocol?: string;
  destination_port?: number;
  bytes_transferred?: number;
  country?: string;
  ml_prediction?: string;
  ml_confidence?: number;
}

interface EventStreamContextValue {
  connectionState: WebSocketConnectionState;
  streamEvents: StreamSecurityEvent[];
  clearStreamEvents: () => void;
}

const EventStreamContext = createContext<EventStreamContextValue>({
  connectionState: "disconnected",
  streamEvents: [],
  clearStreamEvents: () => {},
});

const MAX_STREAM_EVENTS = 25;

function buildWebSocketUrl(): string {
  const base = api.defaults.baseURL || "";
  if (base.startsWith("https://")) {
    return `${base.replace("https://", "wss://")}/ws/events`;
  }
  if (base.startsWith("http://")) {
    return `${base.replace("http://", "ws://")}/ws/events`;
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws/events`;
}

export function EventStreamProvider({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();

  const [connectionState, setConnectionState] = useState<WebSocketConnectionState>("disconnected");
  const [streamEvents, setStreamEvents] = useState<StreamSecurityEvent[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const invalidateTimerRef = useRef<number | null>(null);
  const pendingInvalidationsRef = useRef<Set<string>>(new Set());
  const retryAttemptRef = useRef(0);
  const syntheticCounterRef = useRef(0);
  const disposedRef = useRef(false);

  const clearStreamEvents = useCallback(() => {
    setStreamEvents([]);
  }, []);

  const scheduleInvalidations = useCallback(
    (keys: string[]) => {
      keys.forEach((k) => pendingInvalidationsRef.current.add(k));
      if (invalidateTimerRef.current !== null) return;

      invalidateTimerRef.current = window.setTimeout(() => {
        invalidateTimerRef.current = null;
        const toInvalidate = Array.from(pendingInvalidationsRef.current);
        pendingInvalidationsRef.current.clear();

        toInvalidate.forEach((key) => {
          void queryClient.invalidateQueries({ queryKey: [key] });
        });
      }, 300);
    },
    [queryClient]
  );

  useEffect(() => {
    disposedRef.current = false;

    const cleanupConnection = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (invalidateTimerRef.current !== null) {
        window.clearTimeout(invalidateTimerRef.current);
        invalidateTimerRef.current = null;
      }
      if (wsRef.current) {
        const socket = wsRef.current;
        wsRef.current = null;
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          socket.close(1000, "Client session ended");
        }
      }
    };

    if (!token) {
      cleanupConnection();
      setConnectionState("disconnected");
      setStreamEvents([]);
      retryAttemptRef.current = 0;
      return;
    }

    const connect = async () => {
      if (disposedRef.current || !useAuthStore.getState().token) return;
      if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
        return;
      }

      try {
        // Obtain a short-lived, single-use, org-bound WebSocket ticket over HTTPS/HTTP
        const ticketRes = await api.post<{ ticket: string; expires_in: number }>("/api/auth/ws-ticket");
        const ticket = ticketRes.data?.ticket;
        if (!ticket || disposedRef.current || !useAuthStore.getState().token) {
          return;
        }

        const wsUrl = buildWebSocketUrl();
        const socket = new WebSocket(wsUrl, ["ticket", ticket]);
        wsRef.current = socket;

        socket.onopen = () => {
          if (disposedRef.current) {
            socket.close(1000);
            return;
          }
          retryAttemptRef.current = 0;
          setConnectionState("connected");
        };

        socket.onmessage = (msgEvent) => {
          let payload: Record<string, any>;
          try {
            payload = JSON.parse(msgEvent.data);
          } catch {
            // Safely ignore malformed frames
            return;
          }

          if (!payload || typeof payload !== "object") return;

          // 1. Handle backend control messages without rendering them as security events
          if (payload.type === "ALERT_UPDATED" || payload.type === "NEW_ALERT") {
            scheduleInvalidations(["alerts", "recentAlerts", "alertStats", "analyticsDashboard", "riskScore", "mitreOverview"]);
            return;
          }
          if (payload.type === "CHAIN_UPDATED") {
            scheduleInvalidations(["attackChains"]);
            return;
          }

          // 2. Ignore non-event frames
          if (!payload.event_type || !payload.source_ip) return;

          const isSynthetic = Boolean(payload.is_synthetic) || payload.event_stream_type === "synthetic_demo";
          const isHistoricalReplay = payload.event_stream_type === "historical_replay";
          const isLiveIngested = !isSynthetic && !isHistoricalReplay;

          const streamKey =
            typeof payload.id === "number"
              ? `event-${payload.id}`
              : `syn-${Date.now()}-${++syntheticCounterRef.current}`;

          const normalizedEvent: StreamSecurityEvent = {
            ...payload,
            source_ip: String(payload.source_ip),
            event_type: String(payload.event_type),
            _streamKey: streamKey,
            is_synthetic: isSynthetic,
            event_stream_type:
              payload.event_stream_type || (isSynthetic ? "synthetic_demo" : "live_event"),
          };

          setStreamEvents((prev) => {
            // Deduplicate DB/live events by id
            if (typeof normalizedEvent.id === "number") {
              const filtered = prev.filter((item) => item.id !== normalizedEvent.id);
              return [normalizedEvent, ...filtered].slice(0, MAX_STREAM_EVENTS);
            }
            return [normalizedEvent, ...prev].slice(0, MAX_STREAM_EVENTS);
          });

          // Only genuine live-ingested events trigger dashboard telemetry/analytics refreshes
          if (isLiveIngested) {
            scheduleInvalidations([
              "events",
              "eventStats",
              "riskScore",
              "ruleStats",
              "analyticsDashboard",
              "alertStats",
              "recentAlerts",
              "alerts",
              "attackChains",
              "threatIntel",
              "mitreOverview",
            ]);
          }
        };

        socket.onerror = () => {
          // onclose handles reconnect backoff
        };

        socket.onclose = () => {
          if (wsRef.current === socket) {
            wsRef.current = null;
          }
          if (disposedRef.current || !useAuthStore.getState().token) {
            setConnectionState("disconnected");
            return;
          }

          setConnectionState("reconnecting");
          const attempt = retryAttemptRef.current;
          retryAttemptRef.current = Math.min(attempt + 1, 6);
          const backoffMs = Math.min(1000 * Math.pow(2, attempt), 30000) + Math.floor(Math.random() * 500);

          reconnectTimerRef.current = window.setTimeout(() => {
            reconnectTimerRef.current = null;
            void connect();
          }, backoffMs);
        };
      } catch {
        if (disposedRef.current || !useAuthStore.getState().token) {
          setConnectionState("disconnected");
          return;
        }
        setConnectionState("reconnecting");
        const attempt = retryAttemptRef.current;
        retryAttemptRef.current = Math.min(attempt + 1, 6);
        const backoffMs = Math.min(1000 * Math.pow(2, attempt), 30000) + Math.floor(Math.random() * 500);

        reconnectTimerRef.current = window.setTimeout(() => {
          reconnectTimerRef.current = null;
          void connect();
        }, backoffMs);
      }
    };

    void connect();

    return () => {
      disposedRef.current = true;
      cleanupConnection();
      setConnectionState("disconnected");
    };
  }, [token, scheduleInvalidations]);

  return (
    <EventStreamContext.Provider value={{ connectionState, streamEvents, clearStreamEvents }}>
      {children}
    </EventStreamContext.Provider>
  );
}

export function useEventStreamContext() {
  return useContext(EventStreamContext);
}
