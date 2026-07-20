import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { 
  Search, 
  X, 
  Database, 
  RefreshCw, 
  Upload, 
  ChevronRight, 
  Clock, 
  User, 
  TrendingUp, 
  CheckCircle,
  FileJson
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:5000/api';

// Severity color tokens
const SEVERITY_COLORS = {
  CRITICAL: '#ff6b6b',
  HIGH: '#ea580c',
  MEDIUM: '#f59e0b',
  LOW: '#10b981',
};

function App() {
  // Logs lists & Loading
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [serverOnline, setServerOnline] = useState(true);

  // Command K search & Dropdown Builder panel
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [commandFilters, setCommandFilters] = useState([]); // filters: { type, value }
  const [severityFilter, setSeverityFilter] = useState('ALL'); // ALL, HIGH, MEDIUM, LOW

  // Pagination states
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalLogs, setTotalLogs] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState('timestamp');
  const [sortOrder, setSortOrder] = useState('desc');

  // Accordion Expand card
  const [expandedLogId, setExpandedLogId] = useState(null);

  // Gamified drag-drop upload states
  const [dragOverPage, setDragOverPage] = useState(false);
  const [uploadTicker, setUploadTicker] = useState(null); // { progress, total, current }
  const [showUploadPanel, setShowUploadPanel] = useState(false);

  // Toast Notification states
  const [toast, setToast] = useState(null);

  // Metadata cockpit details
  const [metadata, setMetadata] = useState({
    filterOptions: { severities: [], statuses: [], actors: [], actions: [], regions: [], resourceTypes: [] },
    stats: {
      totalLogs: 0,
      severityCounts: { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 },
      statusCounts: { Unresolved: 0, Resolved: 0, InProgress: 0 }
    }
  });

  // Time details for Threat Clock
  const [currentTime, setCurrentTime] = useState(new Date().toUTCString().replace('GMT', 'UTC'));

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toUTCString().replace('GMT', 'UTC'));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Metadata & Stats
  const fetchMetadata = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/logs/metadata`);
      if (res.data.success) {
        setMetadata(res.data);
        setServerOnline(true);
      }
    } catch (err) {
      console.error('Failed to load cockpit metadata', err);
      setServerOnline(false);
    }
  };

  // Fetch Logs table records
  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit,
        sortBy,
        sortOrder,
      };

      // Set severity filters
      if (severityFilter === 'HIGH') {
        params.severity = 'HIGH'; // backends filters High, we map visually
      } else if (severityFilter === 'MEDIUM') {
        params.severity = 'MEDIUM';
      } else if (severityFilter === 'LOW') {
        params.severity = 'LOW';
      }

      // Add other filters
      let globalQuery = '';
      commandFilters.forEach(f => {
        if (f.type === 'global') {
          globalQuery += ' ' + f.value;
        } else {
          params[f.type] = f.value;
        }
      });

      if (globalQuery.trim() !== '') {
        params.search = globalQuery.trim();
      }

      const res = await axios.get(`${API_BASE_URL}/logs`, { params });
      if (res.data.success) {
        setLogs(res.data.data);
        setTotalLogs(res.data.pagination.total);
        setTotalPages(res.data.pagination.totalPages || 1);
        setServerOnline(true);
      }
    } catch (err) {
      console.error('Failed to load table logs', err);
      setServerOnline(false);
    } finally {
      // Simulate skeleton delay for trendy loading interaction
      setTimeout(() => {
        setLoading(false);
      }, 300);
    }
  };

  useEffect(() => {
    fetchMetadata();
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [page, limit, commandFilters, severityFilter, sortBy, sortOrder]);

  // Command K search input handlers
  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const query = searchQuery.trim();
      if (!query) return;

      const match = query.match(/^(actor|action|severity|status|region|resourceType):(.+)$/i);
      if (match) {
        const type = match[1].toLowerCase();
        const value = match[2].trim();
        addFilterTag(type, value);
      } else {
        addFilterTag('global', query);
      }
      setSearchQuery('');
      setIsSearchFocused(false);
    }
  };

  const addFilterTag = (type, value) => {
    const exists = commandFilters.some(f => f.type === type && f.value === value);
    if (!exists) {
      setCommandFilters(prev => [...prev, { type, value }]);
      setPage(1);
    }
  };

  const removeFilterTag = (index) => {
    setCommandFilters(prev => prev.filter((_, idx) => idx !== index));
    setPage(1);
  };

  const clearAllFilters = () => {
    setCommandFilters([]);
    setSearchQuery('');
    setSeverityFilter('ALL');
    setPage(1);
  };

  // Chevron Accordion expands toggle
  const toggleExpandRow = (id) => {
    setExpandedLogId(prev => prev === id ? null : id);
  };

  // Find Context Delta (±5 seconds logs) from memory
  const getDeltaContext = (currentLog) => {
    if (!currentLog) return { before: null, after: null };
    const currentMs = new Date(currentLog.timestamp).getTime();
    
    let before = null;
    let after = null;
    let beforeDiff = Infinity;
    let afterDiff = Infinity;

    logs.forEach(item => {
      if (item._id === currentLog._id) return;
      const itemMs = new Date(item.timestamp).getTime();
      const diff = itemMs - currentMs;

      if (diff < 0) {
        const absDiff = Math.abs(diff + 5000);
        if (absDiff < beforeDiff && Math.abs(diff) < 30000) {
          beforeDiff = absDiff;
          before = item;
        }
      } else {
        const absDiff = Math.abs(diff - 5000);
        if (absDiff < afterDiff && Math.abs(diff) < 30000) {
          afterDiff = absDiff;
          after = item;
        }
      }
    });

    return { before, after };
  };

  // Column sort toggling
  const handleSortClick = (field) => {
    if (sortBy === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  // In-Memory dynamic top actor calculation
  const getTopActorName = () => {
    if (logs.length === 0) return 'None';
    const counts = {};
    logs.forEach(l => {
      counts[l.actor] = (counts[l.actor] || 0) + 1;
    });
    let topName = 'None';
    let maxVal = 0;
    Object.keys(counts).forEach(k => {
      if (counts[k] > maxVal) {
        maxVal = counts[k];
        topName = k;
      }
    });
    // Truncate email format
    const namePart = topName.split('@')[0];
    return `${namePart} (${maxVal} actions)`;
  };

  // --- Dynamic SVG Sparkline Generator ---
  const renderSparkline = () => {
    const bins = metadata.stats.sparklineBins || Array(12).fill(0);
    const maxCount = Math.max(...bins, 1);
    const points = bins.map((val, idx) => {
      const x = (idx / 11) * 260; // scale width
      const y = 35 - (val / maxCount) * 28; // scale height (y coordinates flip)
      return `${x},${y}`;
    }).join(' ');

    return (
      <svg width="100%" height="40" viewBox="0 0 260 40" style={{ overflow: 'visible' }}>
        <polyline
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2"
          points={points}
        />
        {/* Draw dots on vertices */}
        {bins.map((val, idx) => {
          const x = (idx / 11) * 260;
          const y = 35 - (val / maxCount) * 28;
          return <circle key={idx} cx={x} cy={y} r="2.5" fill="#ffffff" stroke="var(--primary)" strokeWidth="1.5" />;
        })}
      </svg>
    );
  };

  // --- Dynamic SVG Concentric Severity Donut Radar ---
  const renderConcentricDonut = () => {
    const total = (metadata.stats.severityCounts.CRITICAL || 0) + 
                  (metadata.stats.severityCounts.HIGH || 0) + 
                  (metadata.stats.severityCounts.MEDIUM || 0) + 
                  (metadata.stats.severityCounts.LOW || 0) || 1;

    const highVal = (metadata.stats.severityCounts.CRITICAL || 0) + (metadata.stats.severityCounts.HIGH || 0);
    const medVal = metadata.stats.severityCounts.MEDIUM || 0;
    const lowVal = metadata.stats.severityCounts.LOW || 0;

    const highPct = Math.round((highVal / total) * 100);
    const medPct = Math.round((medVal / total) * 100);
    const lowPct = Math.round((lowVal / total) * 100);

    const circumference = (r) => 2 * Math.PI * r;

    const getStrokeDash = (pct, r) => {
      const c = circumference(r);
      const strokeVal = (pct / 100) * c;
      return `${strokeVal} ${c}`;
    };

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <svg width="70" height="70" viewBox="0 0 80 80">
          {/* Ring 1: Critical/High (Outer) */}
          <circle cx="40" cy="40" r="30" fill="none" stroke="#f1f5f9" strokeWidth="4" />
          <circle cx="40" cy="40" r="30" fill="none" stroke="var(--color-critical)" strokeWidth="4"
            strokeDasharray={getStrokeDash(highPct, 30)}
            strokeDashoffset={circumference(30) * 0.25} // start at top
            strokeLinecap="round"
          />

          {/* Ring 2: Medium (Middle) */}
          <circle cx="40" cy="40" r="22" fill="none" stroke="#f1f5f9" strokeWidth="4" />
          <circle cx="40" cy="40" r="22" fill="none" stroke="var(--color-medium)" strokeWidth="4"
            strokeDasharray={getStrokeDash(medPct, 22)}
            strokeDashoffset={circumference(22) * 0.25}
            strokeLinecap="round"
          />

          {/* Ring 3: Low (Inner) */}
          <circle cx="40" cy="40" r="14" fill="none" stroke="#f1f5f9" strokeWidth="4" />
          <circle cx="40" cy="40" r="14" fill="none" stroke="var(--color-low)" strokeWidth="4"
            strokeDasharray={getStrokeDash(lowPct, 14)}
            strokeDashoffset={circumference(14) * 0.25}
            strokeLinecap="round"
          />
        </svg>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '11px', fontWeight: 600 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-critical)' }}></span>
            <span style={{ color: 'var(--text-secondary)' }}>High/Critical: {highPct}%</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-medium)' }}></span>
            <span style={{ color: 'var(--text-secondary)' }}>Medium: {medPct}%</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-low)' }}></span>
            <span style={{ color: 'var(--text-secondary)' }}>Low: {lowPct}%</span>
          </div>
        </div>
      </div>
    );
  };

  // --- Drag & Drop file absorption ---
  const handleDragOverPage = (e) => {
    e.preventDefault();
    setDragOverPage(true);
  };

  const handleDragLeavePage = (e) => {
    e.preventDefault();
    if (e.clientX === 0 || e.clientY === 0) {
      setDragOverPage(false);
    }
  };

  const handleDropPage = async (e) => {
    e.preventDefault();
    setDragOverPage(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith('.json')) {
        const reader = new FileReader();
        reader.onload = async (evt) => {
          try {
            const json = JSON.parse(evt.target.result);
            if (Array.isArray(json)) {
              await absorbLogs(json);
            } else {
              alert('JSON must be a log array.');
            }
          } catch (err) {
            alert('Failed to parse file.');
          }
        };
        reader.readAsText(file);
      }
    }
  };

  const handleAutoMockIngestion = async () => {
    const mockLogs = [];
    const actors = [
      'priya.nair@company.com', 'john.doe@company.com', 'admin@company.com', 
      'robot.worker@company.com', 'alice.smith@company.com', 'security.scanner@company.com'
    ];
    const roles = ['Developer', 'Admin', 'User', 'System', 'Audit'];
    const actions = ['Login', 'Logout', 'CreateResource', 'DeleteResource', 'UpdateResource', 'AccessDenied', 'ReadResource'];
    const resources = ['/api/v1/users', '/api/v1/payment', '/api/v1/settings', '/api/v1/auth', '/api/v1/admin'];
    const resourceTypes = ['API_ENDPOINT', 'DATABASE', 'CONFIG_FILE', 'USER_ACCOUNT'];
    const regions = ['us-east-1', 'eu-west-1', 'ap-south-1', 'us-west-2', 'sa-east-1'];

    for (let i = 0; i < 10000; i++) {
      const severityRand = Math.random();
      let severity = 'LOW';
      if (severityRand > 0.96) severity = 'CRITICAL';
      else if (severityRand > 0.86) severity = 'HIGH';
      else if (severityRand > 0.55) severity = 'MEDIUM';

      const statusRand = Math.random();
      let status = 'Resolved';
      if (statusRand > 0.8) status = 'Unresolved';
      else if (statusRand > 0.6) status = 'InProgress';

      const ip = `192.168.1.${Math.floor(Math.random() * 254) + 1}`;
      const timestamp = new Date();
      timestamp.setMinutes(timestamp.getMinutes() - Math.floor(Math.random() * 43200));

      mockLogs.push({
        actor: actors[Math.floor(Math.random() * actors.length)],
        role: roles[Math.floor(Math.random() * roles.length)],
        action: actions[Math.floor(Math.random() * actions.length)],
        resource: resources[Math.floor(Math.random() * resources.length)],
        resourceType: resourceTypes[Math.floor(Math.random() * resourceTypes.length)],
        ipAddress: ip,
        region: regions[Math.floor(Math.random() * regions.length)],
        severity,
        status,
        timestamp: timestamp.toISOString()
      });
    }

    await absorbLogs(mockLogs);
  };

  const absorbLogs = async (logArray) => {
    setUploadTicker({ progress: 0, total: logArray.length, current: 0 });

    try {
      const res = await axios.post(`${API_BASE_URL}/logs/bulk`, logArray);
      if (res.data.success) {
        // Tick up ingestion alert
        let count = 0;
        const total = logArray.length;
        const interval = setInterval(() => {
          count += Math.floor(total / 30);
          if (count >= total) {
            count = total;
            clearInterval(interval);
            setTimeout(() => {
              setUploadTicker(null);
              fetchMetadata();
              fetchLogs();
              // Trigger Toast Notification on bottom-left
              // We detect anomalies if any critical severity logs exist
              const criticalsCount = logArray.filter(l => l.severity === 'CRITICAL').length;
              setToast({
                message: `✅ ${total.toLocaleString()} logs ingested. ${criticalsCount} anomalies detected.`,
                active: true
              });
              // Auto-dismiss toast
              setTimeout(() => {
                setToast(null);
              }, 4000);
            }, 1000);
          }
          setUploadTicker(prev => prev ? { ...prev, current: count, progress: Math.floor((count / total) * 100) } : null);
        }, 30);
      } else {
        alert('Ingestion failed: ' + res.data.error);
        setUploadTicker(null);
      }
    } catch (err) {
      console.error('Ingestion connection check failed', err);
      alert('Ingestion upload failed.');
      setUploadTicker(null);
    }
  };

  // Truncate path helpers
  const renderPathCell = (path) => {
    if (!path) return '-';
    if (path.length <= 26) return path;
    const truncated = path.substring(0, 12) + '...' + path.substring(path.length - 12);
    return (
      <span className="truncated-path" data-path={path}>
        {truncated}
      </span>
    );
  };

  return (
    <div 
      className="app-container"
      onDragOver={handleDragOverPage}
      onDragLeave={handleDragLeavePage}
      onDrop={handleDropPage}
    >
      {/* Bento Grid Cockpit */}
      <section className="bento-grid">
        
        {/* Left stack (Live Pulse & Sparkline Widgets) */}
        <div className="bento-left-col">
          <div className="bento-widget" style={{ minHeight: '120px' }}>
            <div className="cockpit-header-row">
              <div className="logo-block">
                <div className="logo-mark">
                  <Database size={16} />
                </div>
                <h1 className="logo-title">AegisLog Command Center</h1>
              </div>

              <button 
                className="btn btn-primary"
                onClick={() => setShowUploadPanel(!showUploadPanel)}
                style={{ padding: '6px 12px', fontSize: '12px' }}
              >
                <Upload size={13} />
                Upload Logs
              </button>
            </div>

            {/* In-Bento drag drop area */}
            {showUploadPanel && (
              <div 
                style={{
                  border: '1.5px dashed rgba(79, 70, 229, 0.2)',
                  padding: '16px',
                  borderRadius: '8px',
                  textAlign: 'center',
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                  backgroundColor: 'var(--bg-primary)'
                }}
              >
                Drag & Drop `.json` files here or <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }} onClick={handleAutoMockIngestion}>generate 10k logs</span> dynamically.
              </div>
            )}
          </div>

          <div className="bento-widget">
            <div className="builder-section-title">24Hr Activity Sparkline</div>
            <div style={{ marginTop: '8px' }}>
              {renderSparkline()}
            </div>
          </div>
        </div>

        {/* Right stack (Threat Metrics, Donut chart, Top Actor widgets) */}
        <div className="bento-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          
          {/* Row 1: System Status Metrics (Total, Unresolved, In Progress, Resolved) */}
          <div className="bento-widget" style={{ gridColumn: 'span 2', padding: '16px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="builder-section-title">Telemetry Status Matrix</div>
              <div className="header-status" style={{ fontSize: '11px', textTransform: 'none', fontFamily: 'var(--font-mono)' }}>
                <Clock size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                {currentTime.split(' ')[4]} UTC
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginTop: '8px' }}>
              <div style={{ padding: '6px 10px', backgroundColor: 'var(--bg-primary)', borderRadius: '8px', border: '0.5px solid var(--border-color)' }}>
                <div style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase' }}>Total Ingested</div>
                <div style={{ fontSize: '16px', fontWeight: 800, marginTop: '2px', color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
                  {metadata.stats.totalLogs.toLocaleString()}
                </div>
              </div>
              <div style={{ padding: '6px 10px', backgroundColor: 'var(--bg-primary)', borderRadius: '8px', border: '0.5px solid var(--border-color)' }}>
                <div style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase' }}>Unresolved</div>
                <div style={{ fontSize: '16px', fontWeight: 800, marginTop: '2px', color: 'var(--color-critical)', fontFamily: 'var(--font-mono)' }}>
                  {metadata.stats.statusCounts.Unresolved.toLocaleString()}
                </div>
              </div>
              <div style={{ padding: '6px 10px', backgroundColor: 'var(--bg-primary)', borderRadius: '8px', border: '0.5px solid var(--border-color)' }}>
                <div style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase' }}>In Progress</div>
                <div style={{ fontSize: '16px', fontWeight: 800, marginTop: '2px', color: '#8b5cf6', fontFamily: 'var(--font-mono)' }}>
                  {metadata.stats.statusCounts.InProgress.toLocaleString()}
                </div>
              </div>
              <div style={{ padding: '6px 10px', backgroundColor: 'var(--bg-primary)', borderRadius: '8px', border: '0.5px solid var(--border-color)' }}>
                <div style={{ fontSize: '9px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase' }}>Resolved</div>
                <div style={{ fontSize: '16px', fontWeight: 800, marginTop: '2px', color: 'var(--color-low)', fontFamily: 'var(--font-mono)' }}>
                  {metadata.stats.statusCounts.Resolved.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Severity Radar and Top Active Actor */}
          <div className="bento-widget">
            <div className="builder-section-title">Severity Radar</div>
            <div style={{ marginTop: '4px' }}>
              {renderConcentricDonut()}
            </div>
          </div>

          <div className="bento-widget" style={{ justifyContent: 'center' }}>
            <div className="builder-section-title">Top Active Actor</div>
            <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px', wordBreak: 'break-all' }}>
              👤 {getTopActorName()}
            </div>
          </div>

        </div>
      </section>

      {/* Spotlight Command K Search Bar */}
      <section className="command-bar-wrapper">
        <div className="command-input-container">
          <Search size={16} className="command-search-icon" />
          <input
            type="text"
            className="command-input"
            placeholder="🔍 Search logs... try 'actor:priya.nair@company.com', 'action:DELETE', or type key filters"
            value={searchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          {searchQuery && (
            <X size={14} style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setSearchQuery('')} />
          )}
        </div>

        {/* Builder Dropdown Panel */}
        {isSearchFocused && (
          <div className="filter-builder-dropdown" onMouseLeave={() => setIsSearchFocused(false)}>
            <div className="builder-section-title">Quick Filter Builder</div>
            
            <div>
              <div className="builder-section-title" style={{ fontSize: '9px', marginBottom: '4px' }}>Severities</div>
              <div className="builder-pill-row">
                {['ALL', 'HIGH', 'MEDIUM', 'LOW'].map(sev => (
                  <div key={sev} className="builder-pill" onClick={() => {
                    setSeverityFilter(sev);
                    setIsSearchFocused(false);
                  }}>
                    {sev}
                  </div>
                ))}
              </div>
            </div>

            {metadata.filterOptions.actions.length > 0 && (
              <div>
                <div className="builder-section-title" style={{ fontSize: '9px', marginBottom: '4px' }}>Actions</div>
                <div className="builder-pill-row">
                  {metadata.filterOptions.actions.slice(0, 5).map(act => (
                    <div key={act} className="builder-pill" onClick={() => {
                      addFilterTag('action', act);
                      setIsSearchFocused(false);
                    }}>
                      {act}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Smart Filters tags display */}
      {(commandFilters.length > 0 || severityFilter !== 'ALL') && (
        <div className="smart-filters-bar">
          {commandFilters.map((f, idx) => (
            <div key={idx} className="filter-chip">
              <span>{f.type}: {f.value}</span>
              <span className="filter-chip-remove" onClick={() => removeFilterTag(idx)}>
                <X size={10} />
              </span>
            </div>
          ))}

          {severityFilter !== 'ALL' && (
            <div className="filter-chip">
              <span>severity: {severityFilter}</span>
              <span className="filter-chip-remove" onClick={() => setSeverityFilter('ALL')}>
                <X size={10} />
              </span>
            </div>
          )}

          <button className="builder-pill" onClick={clearAllFilters} style={{ marginLeft: 'auto', padding: '2px 8px', fontSize: '10px' }}>
            Reset Filters
          </button>
        </div>
      )}

      {/* Threat Spectrum Table */}
      <main className="spectrum-table-card">
        <table className="spectrum-table">
          <thead>
            <tr>
              <th style={{ width: '40px' }}></th>
              <th onClick={() => handleSortClick('status')}>
                Status {sortBy === 'status' && <span className="th-caret">{sortOrder === 'desc' ? '▼' : '▲'}</span>}
              </th>
              <th onClick={() => handleSortClick('severity')}>
                Severity {sortBy === 'severity' && <span className="th-caret">{sortOrder === 'desc' ? '▼' : '▲'}</span>}
              </th>
              <th onClick={() => handleSortClick('actor')}>
                Actor {sortBy === 'actor' && <span className="th-caret">{sortOrder === 'desc' ? '▼' : '▲'}</span>}
              </th>
              <th onClick={() => handleSortClick('action')}>
                Action {sortBy === 'action' && <span className="th-caret">{sortOrder === 'desc' ? '▼' : '▲'}</span>}
              </th>
              <th>Resource</th>
              <th onClick={() => handleSortClick('timestamp')}>
                Time {sortBy === 'timestamp' && <span className="th-caret">{sortOrder === 'desc' ? '▼' : '▲'}</span>}
              </th>
              <th style={{ width: '40px' }}></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              // Shimmer Skeletons
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="skeleton-row">
                  <td colSpan="8">
                    <div className="skeleton-text"></div>
                  </td>
                </tr>
              ))
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '40px 10px', color: 'var(--text-secondary)' }}>
                  No matching log entries. Use command filters or seeds.
                </td>
              </tr>
            ) : (
              logs.map((log) => {
                const isExpanded = expandedLogId === log._id;
                const deltaContext = isExpanded ? getDeltaContext(log) : null;
                const isUnresolved = log.status === 'Unresolved';

                return (
                  <React.Fragment key={log._id}>
                    <tr>
                      <td>
                        <ChevronRight 
                          size={14} 
                          className={`toggle-chevron ${isExpanded ? 'expanded' : ''}`}
                          onClick={() => toggleExpandRow(log._id)}
                        />
                      </td>
                      <td>
                        <div className="status-indicator-pills">
                          <span className={`status-pill-dot ${log.status?.toLowerCase()}`}></span>
                          <span style={{ fontWeight: 600 }}>{log.status}</span>
                        </div>
                      </td>
                      <td>
                        {/* Heatmap stripe indicators */}
                        <span className={`row-heatmap-stripe ${log.severity?.toLowerCase()} ${isUnresolved ? 'unresolved' : ''}`}></span>
                        <span style={{ 
                          fontWeight: 700, 
                          color: SEVERITY_COLORS[log.severity] || 'inherit', 
                          fontSize: '11px',
                          textTransform: 'uppercase'
                        }}>
                          {log.severity}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700 }}>{log.actor}</td>
                      <td style={{ fontWeight: 600, color: log.severity === 'CRITICAL' ? 'var(--color-critical)' : 'inherit' }}>
                        {log.action}
                      </td>
                      <td>{renderPathCell(log.resource)}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </td>
                      <td>
                        <FileJson size={14} className="investigate-icon" onClick={() => toggleExpandRow(log._id)} style={{ cursor: 'pointer' }} />
                      </td>
                    </tr>

                    {/* Expandable Accordion payload */}
                    {isExpanded && (
                      <tr>
                        <td colSpan="8" style={{ padding: 0 }}>
                          <div className="expanded-row-container">
                            <div className="builder-section-title" style={{ marginBottom: '8px' }}>Raw JSON details:</div>
                            <pre className="json-pane">
                              {JSON.stringify(log, null, 2)}
                            </pre>

                            {/* Timeline Forensic Context */}
                            <div className="delta-context-box" style={{ marginTop: '12px' }}>
                              <div className="builder-section-title" style={{ fontSize: '9px', marginBottom: '6px' }}>±5s Timeline Context</div>
                              
                              {deltaContext?.before ? (
                                <div className="delta-context-row before">
                                  <span>-5s: <strong>{deltaContext.before.action}</strong> by {deltaContext.before.actor}</span>
                                  <span style={{ fontFamily: 'var(--font-mono)' }}>{new Date(deltaContext.before.timestamp).toLocaleTimeString()}</span>
                                </div>
                              ) : (
                                <div className="delta-context-row before" style={{ color: 'var(--text-muted)' }}>
                                  No events 5s before.
                                </div>
                              )}

                              {deltaContext?.after ? (
                                <div className="delta-context-row after">
                                  <span>+5s: <strong>{deltaContext.after.action}</strong> by {deltaContext.after.actor}</span>
                                  <span style={{ fontFamily: 'var(--font-mono)' }}>{new Date(deltaContext.after.timestamp).toLocaleTimeString()}</span>
                                </div>
                              ) : (
                                <div className="delta-context-row after" style={{ color: 'var(--text-muted)' }}>
                                  No events 5s after.
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>

        {/* Chic Pagination */}
        {totalPages > 1 && (
          <footer className="chic-pagination">
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 500 }}>
              Showing {((page - 1) * limit) + 1} - {Math.min(page * limit, totalLogs)} of {totalLogs.toLocaleString()} logs
            </div>

            <div className="pagination-nav">
              <button 
                className="builder-pill" 
                onClick={() => setPage(prev => Math.max(1, prev - 1))}
                disabled={page === 1}
              >
                &lt;
              </button>

              <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Page{' '}
                <input 
                  type="text" 
                  className="pagination-input" 
                  value={page}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    if (val > 0 && val <= totalPages) setPage(val);
                  }}
                />{' '}
                of {totalPages}
              </span>

              <button 
                className="builder-pill" 
                onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
                disabled={page === totalPages}
              >
                &gt;
              </button>
            </div>
          </footer>
        )}
      </main>

      {/* Gamified Bulk Upload Page overlay */}
      {dragOverPage && (
        <div className="absorption-overlay">
          <div className="scanning-grid"></div>
          <div className="laser-scanline"></div>
          <div className="scanner-text">
            <Upload size={48} style={{ color: '#10b981' }} />
            <span>Drop JSON file to seed log cockpit dashboard...</span>
          </div>
        </div>
      )}

      {/* Absorption progress ticker */}
      {uploadTicker && (
        <div className="upload-ticker">
          Ingesting logs: {uploadTicker.current.toLocaleString()} / {uploadTicker.total.toLocaleString()} ({uploadTicker.progress}%)
        </div>
      )}

      {/* sliding bottom-left toast notification */}
      {toast && (
        <div className="toast-alert">
          <CheckCircle size={16} style={{ color: '#10b981' }} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
