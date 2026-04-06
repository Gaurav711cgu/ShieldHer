import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { sosAPI, incidentsAPI, userAPI } from '../services/api';

const PINK = '#C2185B';
const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

// Fix leaflet default icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const userIcon = L.divIcon({
  html: '<div style="background:#C2185B;width:20px;height:20px;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 8px rgba(194,24,91,0.5)"></div>',
  iconSize: [20, 20], iconAnchor: [10, 10],
});

export default function DashboardPage({ user, onLogout }) {
  const [activeSOS, setActiveSOS] = useState(null);
  const [sosHistory, setSosHistory] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [heatmapData, setHeatmapData] = useState([]);
  const [incidentStats, setIncidentStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    loadData();
    setupSocket();
    return () => socketRef.current?.disconnect();
  }, []);

  const loadData = async () => {
    try {
      const [activeRes, historyRes, statsRes] = await Promise.allSettled([
        sosAPI.getActive(),
        sosAPI.getHistory(),
        incidentsAPI.getStats(),
      ]);
      if (activeRes.status === 'fulfilled' && activeRes.value.data.active) {
        setActiveSOS(activeRes.value.data.sos);
        const loc = activeRes.value.data.sos?.currentLocation?.coordinates;
        if (loc) setUserLocation({ lat: loc[1], lng: loc[0] });
        fetchHeatmap(loc?.[1] || 28.6139, loc?.[0] || 77.209);
      }
      if (historyRes.status === 'fulfilled') setSosHistory(historyRes.value.data.history);
      if (statsRes.status === 'fulfilled') setIncidentStats(statsRes.value.data);
    } catch {}
  };

  const fetchHeatmap = async (lat, lng) => {
    try {
      const { data } = await incidentsAPI.getHeatmap(lat, lng, 10000);
      setHeatmapData(data.data);
    } catch {}
  };

  const setupSocket = () => {
    const token = localStorage.getItem('token');
    const socket = io(SOCKET_URL, { auth: { token } });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('sos:triggered', (data) => {
      setActiveSOS(data);
      pushAlert(`🚨 SOS Activated!`, 'danger');
    });

    socket.on('location:update', (data) => {
      setUserLocation({ lat: data.lat, lng: data.lng });
    });

    socket.on('sos:resolved', () => {
      setActiveSOS(null);
      pushAlert(`✅ SOS Resolved — User is safe`, 'success');
    });

    socket.on('incident:new', (data) => {
      pushAlert(`⚠️ New incident reported nearby: ${data.type}`, 'warning');
    });
  };

  const pushAlert = (message, type) => {
    const id = Date.now();
    setAlerts((a) => [{ id, message, type, time: new Date() }, ...a.slice(0, 9)]);
  };

  const handleResolve = async () => {
    if (!activeSOS) return;
    if (!window.confirm('Mark this SOS as resolved?')) return;
    try {
      await sosAPI.resolve(activeSOS._id);
      setActiveSOS(null);
      pushAlert('✅ SOS marked as resolved', 'success');
    } catch {}
  };

  return (
    <div style={styles.shell}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.sidebarLogo}>
          <span style={{ fontSize: 28 }}>🛡️</span>
          <div>
            <div style={styles.sidebarAppName}>ShieldHer</div>
            <div style={styles.sidebarSub}>Guardian Dashboard</div>
          </div>
        </div>

        <div style={styles.sidebarStatus}>
          <div style={{ ...styles.statusDot, background: connected ? '#43A047' : '#E53935' }} />
          <span style={styles.statusLabel}>{connected ? 'Live' : 'Offline'}</span>
        </div>

        {['overview', 'map', 'history', 'alerts'].map((tab) => (
          <button key={tab} style={{ ...styles.navBtn, ...(activeTab === tab ? styles.navBtnActive : {}) }}
            onClick={() => setActiveTab(tab)}>
            {{ overview: '📊', map: '🗺️', history: '📋', alerts: '🔔' }[tab]}
            &nbsp;&nbsp;{tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}

        <div style={{ flex: 1 }} />
        <div style={styles.sidebarUser}>
          <div style={styles.sidebarAvatar}>{user?.name?.[0]?.toUpperCase()}</div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14, color: '#fff' }}>{user?.name}</div>
            <button onClick={onLogout} style={styles.logoutBtn}>Sign out</button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main style={styles.main}>
        {/* Active SOS Banner */}
        {activeSOS && (
          <div style={styles.sosBanner}>
            <div style={styles.sosBannerPulse} />
            <div style={{ flex: 1 }}>
              <div style={styles.sosBannerTitle}>🚨 ACTIVE SOS EMERGENCY</div>
              <div style={styles.sosBannerSub}>
                Triggered: {new Date(activeSOS.createdAt).toLocaleTimeString()} •
                Method: {activeSOS.triggerType} •
                Location: {activeSOS.startLocation?.address || 'See map'}
              </div>
            </div>
            <button style={styles.resolveBtn} onClick={handleResolve}>Mark as Safe ✓</button>
          </div>
        )}

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div>
            <h2 style={styles.pageTitle}>Overview</h2>
            <div style={styles.statsGrid}>
              {[
                { label: 'SOS This Month', value: sosHistory.length, icon: '🚨', color: '#E53935' },
                { label: 'Incidents Reported', value: incidentStats?.total || 0, icon: '⚠️', color: '#FF9800' },
                { label: 'Guardians Active', value: '—', icon: '👥', color: '#43A047' },
                { label: 'Status', value: activeSOS ? 'ALERT' : 'Safe', icon: '🛡️', color: activeSOS ? '#E53935' : PINK },
              ].map((stat) => (
                <div key={stat.label} style={styles.statCard}>
                  <div style={styles.statIcon}>{stat.icon}</div>
                  <div style={{ ...styles.statValue, color: stat.color }}>{stat.value}</div>
                  <div style={styles.statLabel}>{stat.label}</div>
                </div>
              ))}
            </div>

            {incidentStats?.byType && (
              <div style={styles.card}>
                <h3 style={styles.cardTitle}>Incidents by Type</h3>
                {incidentStats.byType.map((t) => (
                  <div key={t._id} style={styles.incidentRow}>
                    <span style={styles.incidentType}>{t._id}</span>
                    <div style={styles.barBg}>
                      <div style={{ ...styles.barFill, width: `${Math.min(100, (t.count / (incidentStats.total || 1)) * 100)}%` }} />
                    </div>
                    <span style={styles.incidentCount}>{t.count}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Recent Alerts</h3>
              {alerts.length === 0 && <p style={{ color: '#999', fontSize: 14 }}>No alerts yet. All quiet.</p>}
              {alerts.slice(0, 5).map((a) => (
                <div key={a.id} style={{ ...styles.alertRow, borderLeftColor: a.type === 'danger' ? '#E53935' : a.type === 'success' ? '#43A047' : '#FF9800' }}>
                  <span style={styles.alertMsg}>{a.message}</span>
                  <span style={styles.alertTime}>{a.time.toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Map Tab */}
        {activeTab === 'map' && (
          <div>
            <h2 style={styles.pageTitle}>Live Safety Map</h2>
            <div style={{ borderRadius: 16, overflow: 'hidden', height: 520, border: '1px solid #F8BBD9' }}>
              <MapContainer
                center={userLocation ? [userLocation.lat, userLocation.lng] : [28.6139, 77.209]}
                zoom={13}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; OpenStreetMap contributors' />

                {/* User live location */}
                {userLocation && (
                  <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
                    <Popup>
                      <strong>📍 User's Live Location</strong><br />
                      {activeSOS && <span style={{ color: '#E53935', fontWeight: 600 }}>⚠️ SOS ACTIVE</span>}
                    </Popup>
                  </Marker>
                )}

                {/* Incident heatmap circles */}
                {heatmapData.slice(0, 200).map((point, i) => (
                  <Circle key={i}
                    center={[point.lat, point.lng]}
                    radius={120}
                    pathOptions={{ fillColor: '#E53935', fillOpacity: point.intensity * 0.08, stroke: false }}
                  />
                ))}
              </MapContainer>
            </div>
            <div style={{ marginTop: 12, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <div style={styles.mapLegendItem}><span style={{ ...styles.legendDot, background: PINK }} />User location</div>
              <div style={styles.mapLegendItem}><span style={{ ...styles.legendDot, background: '#E53935', opacity: 0.5 }} />Incident hotspot</div>
            </div>
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div>
            <h2 style={styles.pageTitle}>SOS History</h2>
            {sosHistory.length === 0 && (
              <div style={styles.emptyState}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>📋</div>
                <p style={{ color: '#999' }}>No SOS events yet. Stay safe!</p>
              </div>
            )}
            {sosHistory.map((sos) => (
              <div key={sos._id} style={styles.historyCard}>
                <div style={{ ...styles.statusBadge, background: sos.status === 'resolved' ? '#E8F5E9' : '#FFEBEE', color: sos.status === 'resolved' ? '#43A047' : '#E53935' }}>
                  {sos.status === 'resolved' ? '✅ Resolved' : '🔴 ' + sos.status}
                </div>
                <div style={styles.historyTitle}>
                  {sos.triggerType.replace('_', ' ').toUpperCase()} — {new Date(sos.createdAt).toLocaleString()}
                </div>
                <div style={styles.historyDetail}>📍 {sos.startLocation?.address || 'Location recorded'}</div>
                <div style={styles.historyDetail}>👥 Notified {sos.notifiedGuardians?.length || 0} guardians</div>
                {sos.resolvedAt && (
                  <div style={styles.historyDetail}>
                    ✅ Resolved at {new Date(sos.resolvedAt).toLocaleTimeString()}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Alerts Tab */}
        {activeTab === 'alerts' && (
          <div>
            <h2 style={styles.pageTitle}>Live Alerts</h2>
            {alerts.length === 0 && (
              <div style={styles.emptyState}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>🔔</div>
                <p style={{ color: '#999' }}>No alerts yet. All is well.</p>
              </div>
            )}
            {alerts.map((a) => (
              <div key={a.id} style={{ ...styles.alertCard, borderLeftColor: a.type === 'danger' ? '#E53935' : a.type === 'success' ? '#43A047' : '#FF9800' }}>
                <div style={styles.alertCardMsg}>{a.message}</div>
                <div style={styles.alertCardTime}>{a.time.toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

const styles = {
  shell: { display: 'flex', minHeight: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif' },
  sidebar: { width: 240, background: '#880E4F', display: 'flex', flexDirection: 'column', padding: 20, gap: 8, position: 'sticky', top: 0, height: '100vh' },
  sidebarLogo: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 },
  sidebarAppName: { color: '#fff', fontWeight: 900, fontSize: 18 },
  sidebarSub: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
  sidebarStatus: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  navBtn: { background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.7)', padding: '12px 14px', borderRadius: 10, textAlign: 'left', fontSize: 14, cursor: 'pointer', width: '100%' },
  navBtnActive: { background: 'rgba(255,255,255,0.15)', color: '#fff', fontWeight: 600 },
  sidebarUser: { display: 'flex', alignItems: 'center', gap: 10, borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: 16 },
  sidebarAvatar: { width: 36, height: 36, borderRadius: 18, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 16, flexShrink: 0 },
  logoutBtn: { background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', fontSize: 12, cursor: 'pointer', padding: 0 },
  main: { flex: 1, padding: 32, overflowY: 'auto' },
  sosBanner: { background: '#E53935', borderRadius: 14, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, position: 'relative', overflow: 'hidden' },
  sosBannerPulse: { width: 12, height: 12, borderRadius: 6, background: '#fff', animation: 'pulse 1s infinite', flexShrink: 0 },
  sosBannerTitle: { color: '#fff', fontWeight: 800, fontSize: 16 },
  sosBannerSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 4 },
  resolveBtn: { background: '#fff', color: '#E53935', border: 'none', borderRadius: 10, padding: '10px 18px', fontWeight: 700, fontSize: 14, cursor: 'pointer', flexShrink: 0 },
  pageTitle: { fontSize: 22, fontWeight: 800, color: '#222', marginBottom: 20 },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 },
  statCard: { background: '#fff', borderRadius: 14, padding: 20, textAlign: 'center', border: '1px solid #F8BBD9' },
  statIcon: { fontSize: 28, marginBottom: 8 },
  statValue: { fontSize: 28, fontWeight: 900 },
  statLabel: { fontSize: 13, color: '#999', marginTop: 4 },
  card: { background: '#fff', borderRadius: 14, padding: 20, marginBottom: 20, border: '1px solid #F8BBD9' },
  cardTitle: { fontSize: 16, fontWeight: 700, color: '#333', marginBottom: 16 },
  incidentRow: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 },
  incidentType: { width: 120, fontSize: 13, color: '#555', textTransform: 'capitalize', flexShrink: 0 },
  barBg: { flex: 1, height: 8, background: '#F5F5F5', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', background: '#C2185B', borderRadius: 4, transition: 'width 0.5s' },
  incidentCount: { fontSize: 13, fontWeight: 700, color: '#333', width: 30, textAlign: 'right' },
  alertRow: { borderLeft: '3px solid', padding: '8px 12px', marginBottom: 8, display: 'flex', justifyContent: 'space-between', background: '#FAFAFA', borderRadius: '0 8px 8px 0' },
  alertMsg: { fontSize: 13, color: '#333' },
  alertTime: { fontSize: 12, color: '#999' },
  mapLegendItem: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#666' },
  legendDot: { width: 12, height: 12, borderRadius: 6, display: 'inline-block' },
  emptyState: { textAlign: 'center', padding: '60px 20px', color: '#999' },
  historyCard: { background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, border: '1px solid #F8BBD9' },
  statusBadge: { display: 'inline-block', padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, marginBottom: 8 },
  historyTitle: { fontWeight: 700, color: '#333', fontSize: 14, marginBottom: 6 },
  historyDetail: { fontSize: 13, color: '#666', marginBottom: 4 },
  alertCard: { background: '#fff', borderLeft: '4px solid', borderRadius: '0 12px 12px 0', padding: '14px 16px', marginBottom: 10 },
  alertCardMsg: { fontSize: 15, fontWeight: 600, color: '#333' },
  alertCardTime: { fontSize: 12, color: '#999', marginTop: 4 },
};
