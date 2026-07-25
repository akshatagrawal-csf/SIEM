import React, { useState, useEffect } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { wsService } from '../services/websocket';

const CriticalAlertToast = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const timers = new Map();

    const unsubscribe = wsService.subscribe((event) => {
      if (!event || typeof event !== 'object') return;

      const severity = (event.severity || '').toString().toLowerCase();
      const riskScore = Number(event.risk_score || 0);

      // Trigger alert toast only if Critical severity or risk_score >= 80
      if (severity === 'critical' || riskScore >= 80) {
        const toastId = event.id || event._id || `${Date.now()}-${Math.random()}`;

        setToasts((prevToasts) => {
          // Prevent duplicate toasts by ID
          if (prevToasts.some((t) => t.id === toastId)) return prevToasts;

          const newToast = {
            id: toastId,
            event_type: event.event_type || event.type || 'Critical Threat Anomaly',
            severity: event.severity || 'Critical',
            source_ip: event.source_ip || event.src_ip || null,
            risk_score: riskScore > 0 ? riskScore : null,
            timestamp: new Date().toLocaleTimeString(),
          };

          // Limit to maximum 3 visible toasts
          return [newToast, ...prevToasts].slice(0, 3);
        });

        // Auto-dismiss toast after 5 seconds
        const timer = setTimeout(() => {
          removeToast(toastId);
          timers.delete(toastId);
        }, 5000);

        timers.set(toastId, timer);
      }
    });

    return () => {
      unsubscribe();
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-siem-card/95 backdrop-blur border border-red-500/40 shadow-2xl animate-fadeIn font-mono text-xs"
          style={{ borderLeft: '4px solid #EF4444' }}
        >
          <div className="p-1.5 rounded-lg bg-red-500/10 text-red-400 shrink-0">
            <ShieldAlert className="w-4 h-4 animate-pulse" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-center mb-1">
              <span className="font-bold text-red-400 uppercase tracking-wide truncate">
                {toast.event_type}
              </span>
              <span className="text-[10px] text-siem-muted ml-2">{toast.timestamp}</span>
            </div>
            <div className="text-[11px] text-siem-secondaryText space-x-2">
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-500/20 text-red-300 font-bold">
                {toast.severity}
              </span>
              {toast.source_ip && (
                <span>IP: <strong className="text-white">{toast.source_ip}</strong></span>
              )}
              {toast.risk_score && (
                <span>Score: <strong className="text-amber-400">{toast.risk_score}/100</strong></span>
              )}
            </div>
          </div>
          <button
            onClick={() => removeToast(toast.id)}
            className="text-siem-muted hover:text-white transition-colors shrink-0 p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

export default CriticalAlertToast;
