import React, { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, Activity, Globe, Shield, RefreshCw, AlertCircle } from 'lucide-react';
import {
  PieChart, Pie, Cell, ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip as RechartsTooltip
} from 'recharts';
import { api } from '../services/api';
import { wsService } from '../services/websocket';
import LiveEventFeed from '../components/LiveEventFeed';

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="glass-panel p-3 border border-siem-border text-xs">
        <p className="text-siem-muted font-mono mb-1">{label}</p>
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center gap-2 font-mono" style={{ color: entry.color || '#fff' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || '#fff' }} />
            <span>{entry.name}: {entry.value}</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const SEVERITY_COLORS = {
  Critical: '#EF4444',
  High: '#F97316',
  Medium: '#F59E0B',
  Low: '#10B981'
};

export default function Dashboard() {
  const [events, setEvents] = useState([]);
  const [eventStats, setEventStats] = useState(null);
  const [riskSummary, setRiskSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [eventsRes, statsRes, riskRes] = await Promise.all([
        api.getEvents(),
        api.getEventStats(),
        api.getRiskSummary()
      ]);
      setEvents(eventsRes || []);
      setEventStats(statsRes || null);
      setRiskSummary(riskRes || null);
    } catch (err) {
      console.error("Error fetching dashboard telemetry:", err);
      setError(err?.message || "Failed to connect to backend telemetry service.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Connect to singleton wsService and subscribe to streaming events to update KPIs in real time
  useEffect(() => {
    wsService.connect();

    const unsubscribe = wsService.subscribe((newEvent) => {
      if (!newEvent || typeof newEvent !== 'object') return;

      setEvents(prevEvents => {
        const newId = newEvent.id || newEvent._id;
        const exists = prevEvents.some(e => (newId && (e.id === newId || e._id === newId)));
        if (exists) return prevEvents;

        const eventWithId = {
          ...newEvent,
          _id: newId || `${Date.now()}-${Math.random()}`
        };

        return [eventWithId, ...prevEvents].slice(0, 200);
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const totalEvents = eventStats?.total_events ?? events.length;
  const criticalIncidents = riskSummary?.critical_event_count ?? events.filter(e => e.severity === 'Critical').length;
  const uniqueMaliciousIps = new Set(events.filter(e => (e.risk_score || 0) > 70).map(e => e.source_ip).filter(Boolean)).size;
  const mlDetections = events.filter(e => e.ml_prediction === 'malicious').length;

  const severityData = eventStats?.by_severity
    ? Object.entries(eventStats.by_severity).map(([name, value]) => ({ name, value }))
    : Object.entries(
        events.reduce((acc, curr) => {
          acc[curr.severity] = (acc[curr.severity] || 0) + 1;
          return acc;
        }, {})
      ).map(([name, value]) => ({ name, value }));

  const timelineData = (() => {
    if (!events || events.length === 0) return [];
    const dateMap = {};
    events.forEach(e => {
      const d = e.timestamp
        ? new Date(e.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })
        : 'Recent';
      dateMap[d] = (dateMap[d] || 0) + 1;
    });
    return Object.entries(dateMap).map(([time, count]) => ({ time, count }));
  })();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-3">
        <RefreshCw className="w-8 h-8 text-siem-cyan animate-spin" />
        <p className="text-sm font-mono text-siem-muted">Connecting to live SOC telemetry stream...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4 p-6 glass-panel rounded-lg border border-red-500/30">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <div className="text-center">
          <h3 className="text-lg font-semibold text-white">Telemetry Connection Failed</h3>
          <p className="text-xs text-siem-muted mt-1 max-w-md">{error}</p>
        </div>
        <button
          onClick={fetchDashboardData}
          className="flex items-center gap-2 px-4 py-2 rounded bg-siem-cyan/20 text-siem-cyan border border-siem-cyan/40 hover:bg-siem-cyan/30 text-xs font-mono font-bold transition-all"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Global Threat Landscape
          </h1>
          <p className="text-xs text-siem-muted mt-1">
            Real-time Security Operations Center Overview
          </p>
        </div>
        <button
          onClick={fetchDashboardData}
          className="flex items-center gap-2 px-3 py-1.5 rounded text-xs font-mono bg-siem-card hover:bg-siem-secondary border border-siem-border text-siem-muted hover:text-white transition-all"
          title="Refresh Telemetry Data"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </header>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { title: "Total Events Ingested", value: totalEvents.toLocaleString(), icon: Activity, color: "text-blue-500", change: riskSummary ? `${riskSummary.total_events_evaluated} evaluated` : "Live telemetry" },
          { title: "Critical Anomalies", value: criticalIncidents.toLocaleString(), icon: ShieldAlert, color: "text-red-500", change: riskSummary?.risk_level ? riskSummary.risk_level : "Severity Critical" },
          { title: "Hostile IP Sources", value: uniqueMaliciousIps.toLocaleString(), icon: Globe, color: "text-amber-500", change: "High Risk IPs (>70)" },
          { title: "ML Model Detections", value: mlDetections.toLocaleString(), icon: Shield, color: "text-indigo-500", change: "Automated ML alerts" }
        ].map((kpi, i) => (
          <div
            key={i}
            className="glass-panel p-5 rounded-lg border border-siem-border bg-siem-card"
          >
            <div className="flex justify-between items-start gap-3">
              <div className="min-w-0 flex-1 pr-1">
                <p className="text-siem-muted text-[11px] font-mono font-medium tracking-wide uppercase truncate" title={kpi.title}>{kpi.title}</p>
                <h3 className="font-bold text-white mt-1.5 tracking-tight break-all truncate text-lg sm:text-xl lg:text-2xl" title={kpi.value}>{kpi.value}</h3>
                <span className="text-[11px] text-emerald-500 font-medium mt-1 inline-block">{kpi.change}</span>
              </div>
              <div className="p-2.5 rounded-md bg-siem-secondary border border-siem-border shrink-0">
                <kpi.icon className={`w-5 h-5 ${kpi.color}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Middle Grid: Severity Donut Chart & Live Event Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Severity Distribution */}
        <div className="glass-panel p-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="font-semibold text-base text-white">Event Severity Breakdown</h3>
              <p className="text-xs text-siem-muted">Categorized risk classification</p>
            </div>
          </div>
          <div className="h-64 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={severityData}
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {severityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={SEVERITY_COLORS[entry.name] || '#6B7280'} stroke="#13141C" />
                  ))}
                </Pie>
                <RechartsTooltip content={<CustomTooltip />} />
                <text x="50%" y="46%" textAnchor="middle" dominantBaseline="middle" fill="#FFFFFF" className="font-bold text-2xl">
                  {totalEvents}
                </text>
                <text x="50%" y="56%" textAnchor="middle" dominantBaseline="middle" fill="#9CA3AF" className="text-xs font-mono">
                  EVENTS
                </text>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Security Feed */}
        <div className="glass-panel p-6 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="font-semibold text-base text-white">Live Security Stream</h3>
              <p className="text-xs text-siem-muted">Real-time incoming telemetry log</p>
            </div>
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-mono bg-blue-500/10 text-blue-400 border border-blue-500/20">
              REALTIME
            </span>
          </div>
          <div className="flex-1 max-h-[260px] overflow-y-auto custom-scrollbar">
            <LiveEventFeed events={events.slice(0, 12)} />
          </div>
        </div>
      </div>

      {/* Security Events Timeline Chart */}
      <div className="glass-panel p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="font-semibold text-base text-white">Security Events Timeline</h3>
            <p className="text-xs text-siem-muted">Telemetry velocity trend by timestamp</p>
          </div>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timelineData}>
              <defs>
                <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E202E" vertical={false} />
              <XAxis dataKey="time" stroke="#6B7280" tickLine={false} axisLine={false} className="text-xs" />
              <YAxis stroke="#6B7280" tickLine={false} axisLine={false} className="text-xs" />
              <RechartsTooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
