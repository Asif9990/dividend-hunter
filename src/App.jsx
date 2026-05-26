import React, { useState, useEffect, useMemo } from 'react';
import { 
  Building2, 
  Calendar as CalendarIcon, 
  Compass, 
  Star, 
  BarChart3, 
  RotateCw, 
  Sun, 
  Moon,
  AlertTriangle,
  Bot
} from 'lucide-react';
import Dashboard from './components/Dashboard';
import MeetingFilters from './components/MeetingFilters';
import MeetingList from './components/MeetingList';
import CalendarView from './components/CalendarView';
import Analytics from './components/Analytics';
import Watchlist from './components/Watchlist';
import MeetingDrawer from './components/MeetingDrawer';
import NotificationCenter from './components/NotificationCenter';
import TelegramAgent from './components/TelegramAgent';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [meetings, setMeetings] = useState([]);
  const [watchlist, setWatchlist] = useState([]);
  const [notes, setNotes] = useState({});
  
  // Loading & Sync States
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState('');
  
  // Styling Theme State
  const [theme, setTheme] = useState('dark');

  // Search & Filter States
  const [search, setSearch] = useState('');
  const [purpose, setPurpose] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [watchedOnly, setWatchedOnly] = useState(false);
  const [hasNotesOnly, setHasNotesOnly] = useState(false);

  // Active meeting drawer state
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Fetch initial data on mount
  useEffect(() => {
    fetchInitialData();
    // Default to dark theme attributes
    document.documentElement.setAttribute('data-theme', 'dark');
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [meetingsRes, watchlistRes, notesRes] = await Promise.all([
        fetch('/api/meetings'),
        fetch('/api/watchlist'),
        fetch('/api/notes')
      ]);

      if (meetingsRes.ok) {
        const meetingsData = await meetingsRes.json();
        setMeetings(meetingsData);
      }
      if (watchlistRes.ok) {
        const watchlistData = await watchlistRes.json();
        setWatchlist(watchlistData);
      }
      if (notesRes.ok) {
        const notesData = await notesRes.json();
        setNotes(notesData);
      }
    } catch (error) {
      console.error('Failed to load initial data from server:', error);
    } finally {
      setLoading(false);
    }
  };

  // Sync data with NSE
  const handleSyncWithNse = async () => {
    setSyncing(true);
    setSyncResult('Syncing with NSE...');
    try {
      const response = await fetch('/api/sync', { method: 'POST' });
      const data = await response.json();
      if (data.success) {
        setSyncResult(`Success! Added ${data.newAdded} new filings.`);
        // Reload all data
        await fetchInitialData();
      } else {
        setSyncResult(`Sync failed: ${data.message}`);
      }
    } catch (error) {
      setSyncResult('Sync failed. Exchange rate limited or offline.');
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncResult(''), 5000);
    }
  };

  // Watchlist Toggle
  const handleToggleWatchlist = async (symbol) => {
    try {
      const response = await fetch('/api/watchlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol })
      });
      const data = await response.json();
      if (data.success) {
        setWatchlist(data.watchlist);
      }
    } catch (error) {
      console.error('Error toggling watchlist:', error);
    }
  };

  // Notes & Reminders Updates
  const handleUpdateNotes = async (meetingId, note, reminder) => {
    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingId, note, reminder })
      });
      const data = await response.json();
      if (data.success) {
        setNotes(prev => {
          const updated = { ...prev };
          if (!note && !reminder) {
            delete updated[meetingId];
          } else {
            updated[meetingId] = data.data;
          }
          return updated;
        });
      }
    } catch (error) {
      console.error('Error updating notes:', error);
      throw error;
    }
  };

  // Theme Toggle
  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  // Open meeting detail drawer
  const handleViewMeeting = (meeting) => {
    setSelectedMeeting(meeting);
    setIsDrawerOpen(true);
  };

  // Dynamic Client-side Filtering
  const filteredMeetings = useMemo(() => {
    let list = [...meetings];

    // Filter: Search
    if (search.trim()) {
      const term = search.toLowerCase();
      list = list.filter(m => 
        (m.bm_symbol && m.bm_symbol.toLowerCase().includes(term)) ||
        (m.sm_name && m.sm_name.toLowerCase().includes(term))
      );
    }

    // Filter: Purpose Category
    if (purpose !== 'All') {
      const pTerm = purpose.toLowerCase();
      list = list.filter(m => {
        const desc = (m.bm_desc || '').toLowerCase();
        const purp = (m.bm_purpose || '').toLowerCase();
        
        if (pTerm === 'dividend') {
          return desc.includes('dividend') || purp.includes('dividend');
        } else if (pTerm === 'results') {
          return desc.includes('results') || desc.includes('financials') || purp.includes('results') || purp.includes('financial');
        } else if (pTerm === 'fund raising') {
          return desc.includes('raise') || desc.includes('raising') || desc.includes('issue of shares') || desc.includes('securities') || purp.includes('fund');
        } else if (pTerm === 'buyback') {
          return desc.includes('buyback') || purp.includes('buyback');
        } else if (pTerm === 'm&a') {
          return desc.includes('merger') || desc.includes('acquisition') || desc.includes('amalgamation') || desc.includes('joint venture') || desc.includes('takeover');
        } else if (pTerm === 'split/bonus') {
          return desc.includes('split') || desc.includes('bonus') || desc.includes('sub-division') || purp.includes('split') || purp.includes('bonus');
        }
        return true;
      });
    }

    // Filter: Date range
    if (fromDate) {
      const fromTime = new Date(fromDate).getTime();
      list = list.filter(m => {
        const mDate = new Date(m.bm_date);
        return mDate.getTime() >= fromTime;
      });
    }

    if (toDate) {
      const toTime = new Date(toDate).getTime();
      list = list.filter(m => {
        const mDate = new Date(m.bm_date);
        return mDate.getTime() <= toTime;
      });
    }

    // Filter: Watched only
    if (watchedOnly) {
      list = list.filter(m => watchlist.includes(m.bm_symbol));
    }

    // Filter: Has Notes only
    if (hasNotesOnly) {
      list = list.filter(m => {
        const id = `${m.bm_symbol}_${m.bm_date}`;
        return notes[id] && (notes[id].note || notes[id].reminder);
      });
    }

    // Default sorting: date ascending
    list.sort((a, b) => new Date(a.bm_date).getTime() - new Date(b.bm_date).getTime());

    return list;
  }, [meetings, search, purpose, fromDate, toDate, watchedOnly, hasNotesOnly, watchlist, notes]);

  return (
    <div className="app">
      {/* Premium Sticky Header */}
      <header className="header">
        <div className="logo-container">
          <Building2 className="logo-icon" />
          <h1 className="logo-text">India Board Meetings Tracker</h1>
        </div>

        <div className="nav-controls">
          {syncResult && (
            <span className="sync-badge" style={{ borderColor: 'hsl(var(--primary) / 0.3)' }}>
              {syncResult}
            </span>
          )}
          
          <button 
            className="btn btn-secondary" 
            onClick={handleSyncWithNse} 
            disabled={syncing}
            style={{ padding: '0.5rem 1rem' }}
          >
            <RotateCw size={16} className={syncing ? 'spinning' : ''} />
            {syncing ? 'Syncing...' : 'Sync with NSE'}
          </button>

          <button className="btn btn-secondary btn-icon" onClick={handleToggleTheme} title="Toggle Theme">
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="main-content">
        
        {/* Real-time Watched Meetings Banner Alerts */}
        <NotificationCenter 
          meetings={meetings} 
          watchlist={watchlist} 
          onViewMeeting={handleViewMeeting} 
        />

        {/* Tab Selection Navigation */}
        <nav className="tabs-navigation">
          <button 
            className={`tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <BarChart3 size={16} /> Dashboard
          </button>
          <button 
            className={`tab-btn ${activeTab === 'explorer' ? 'active' : ''}`}
            onClick={() => setActiveTab('explorer')}
          >
            <Compass size={16} /> Explorer ({filteredMeetings.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
            onClick={() => setActiveTab('calendar')}
          >
            <CalendarIcon size={16} /> Interactive Calendar
          </button>
          <button 
            className={`tab-btn ${activeTab === 'watchlist' ? 'active' : ''}`}
            onClick={() => setActiveTab('watchlist')}
          >
            <Star size={16} /> Watchlist ({watchlist.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'telegram' ? 'active' : ''}`}
            onClick={() => setActiveTab('telegram')}
          >
            <Bot size={16} /> Telegram Agent
          </button>
          <button 
            className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            <BarChart3 size={16} /> Analytics
          </button>
        </nav>

        {/* Tab Content Rendering */}
        {loading ? (
          <div className="empty-state" style={{ height: '300px', border: 'none' }}>
            <RotateCw size={36} className="spinning" style={{ color: 'hsl(var(--primary))' }} />
            <p>Loading database Cache...</p>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <Dashboard 
                meetings={meetings} 
                watchlist={watchlist}
                notes={notes}
                onViewMeeting={handleViewMeeting} 
                onTabChange={setActiveTab}
              />
            )}

            {activeTab === 'explorer' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <MeetingFilters 
                  search={search} setSearch={setSearch}
                  purpose={purpose} setPurpose={setPurpose}
                  fromDate={fromDate} setFromDate={setFromDate}
                  toDate={toDate} setToDate={setToDate}
                  watchedOnly={watchedOnly} setWatchedOnly={setWatchedOnly}
                  hasNotesOnly={hasNotesOnly} setHasNotesOnly={setHasNotesOnly}
                />
                <MeetingList 
                  meetings={filteredMeetings} 
                  watchlist={watchlist}
                  notes={notes}
                  onToggleWatchlist={handleToggleWatchlist}
                  onViewMeeting={handleViewMeeting}
                />
              </div>
            )}

            {activeTab === 'calendar' && (
              <CalendarView 
                meetings={meetings} 
                onViewMeeting={handleViewMeeting}
              />
            )}

            {activeTab === 'watchlist' && (
              <Watchlist 
                meetings={meetings} 
                watchlist={watchlist}
                notes={notes}
                onToggleWatchlist={handleToggleWatchlist}
                onViewMeeting={handleViewMeeting}
                onUpdateNotes={handleUpdateNotes}
              />
            )}

            {activeTab === 'telegram' && (
              <TelegramAgent />
            )}

            {activeTab === 'analytics' && (
              <Analytics meetings={meetings} />
            )}
          </>
        )}
      </main>

      {/* Side Slide Drawer Overlay for Meeting details */}
      <MeetingDrawer 
        meeting={selectedMeeting}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        watchlist={watchlist}
        notes={notes}
        onToggleWatchlist={handleToggleWatchlist}
        onUpdateNotes={handleUpdateNotes}
      />
    </div>
  );
}

export default App;
