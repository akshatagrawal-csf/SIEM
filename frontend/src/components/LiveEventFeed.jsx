import React, { useState, useEffect } from 'react';
import { Clock, AlertTriangle, Shield } from 'lucide-react';
import { wsService } from '../services/websocket';

const LiveEventFeed = ({ events = [], maxItems = 15 }) => {
  const [displayEvents, setDisplayEvents] = useState([]);

  // Populate initial events from REST API props
  useEffect(() => {
    if (events && events.length > 0) {
      setDisplayEvents(prev => {
        if (prev.length === 0) {
          return events.slice(0, 50).map(e => ({
            ...e,
            _id: e._id || e.id || `${Date.now()}-${Math.random()}`
          }));
        }
        return prev;
      });
    }
  }, [events]);

  // Connect to singleton wsService and subscribe to live telemetry stream
  useEffect(() => {
    wsService.connect();

    const unsubscribe = wsService.subscribe((newEvent) => {
      if (!newEvent || typeof newEvent !== 'object') return;

      setDisplayEvents(prev => {
        const newId = newEvent.id || newEvent._id;
        const exists = prev.some(e => (newId && (e.id === newId || e._id === newId)));
        if (exists) return prev;

        const eventWithId = {
          ...newEvent,
          _id: newId || `${Date.now()}-${Math.random()}`
        };

        return [eventWithId, ...prev].slice(0, 50);
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const getSeverityColor = (severity) => {
    switch(severity?.toLowerCase()) {
      case 'critical': return '#FF2255';
      case 'high': return '#FF7700';
      case 'medium': return '#FFB800';
      case 'low': return '#00FF9D';
      default: return '#71717A';
    }
  };

  const getEventIcon = (type) => {
    const t = type?.toLowerCase() || '';
    if (t.includes('login') || t.includes('auth')) return <Shield size={14} />;
    if (t.includes('alert') || t.includes('threat')) return <AlertTriangle size={14} />;
    return <Clock size={14} />;
  };

  return (
    <div className="flex flex-col gap-2.5 font-mono text-xs">
      {displayEvents.slice(0, maxItems).map((evt, idx) => (
        <div 
          key={evt._id || evt.id || `evt-${idx}`} 
          className="flex items-center gap-3 p-3 rounded-xl bg-siem-bg/70 border border-siem-border hover:border-siem-cyan/30 transition-all"
          style={{ borderLeft: `3px solid ${getSeverityColor(evt.severity)}` }}
        >
          <div style={{ color: getSeverityColor(evt.severity) }} className="shrink-0">
            {getEventIcon(evt.event_type || evt.type)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-center mb-0.5">
              <span className="font-bold text-white tracking-wide truncate">{evt.event_type || evt.type || 'Unknown Event'}</span>
              <span className="text-[10px] text-siem-muted shrink-0 ml-2">
                {evt.timestamp ? new Date(evt.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString()}
              </span>
            </div>
            <div className="text-[11px] text-siem-secondaryText truncate">
              {evt.source_ip && (evt.destination_ip || evt.dest_ip) ? (
                <span><strong className="text-siem-cyan">{evt.source_ip}</strong> &rarr; {evt.destination_ip || evt.dest_ip}</span>
              ) : (
                <span>{evt.description || 'Telemetry anomaly logged'}</span>
              )}
              {evt.username && <span className="ml-2 text-siem-cyan font-semibold">@{evt.username}</span>}
            </div>
          </div>
        </div>
      ))}
      {displayEvents.length === 0 && (
        <div className="text-siem-muted text-center p-8">Listening for security telemetry events...</div>
      )}
    </div>
  );
};

export default LiveEventFeed;
