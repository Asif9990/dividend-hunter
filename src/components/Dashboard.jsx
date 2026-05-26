import React from 'react';
import { Calendar, Award, BarChart2, Star, Clock, FileText, ChevronRight } from 'lucide-react';

function Dashboard({ meetings, watchlist, notes, onViewMeeting, onTabChange }) {
  // Calculate today and tomorrow dates in Indian standard time (or general Date comparison)
  const todayStr = new Date().toDateString();
  
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toDateString();

  // Helper to parse NSE date format e.g. "22-Jul-2026"
  const parseNseDate = (dateStr) => {
    return new Date(dateStr);
  };

  // Classify meetings
  const todayMeetings = meetings.filter(m => parseNseDate(m.bm_date).toDateString() === todayStr);
  const tomorrowMeetings = meetings.filter(m => parseNseDate(m.bm_date).toDateString() === tomorrowStr);

  const stats = {
    total: meetings.length,
    dividend: meetings.filter(m => {
      const desc = (m.bm_desc || '').toLowerCase();
      const purp = (m.bm_purpose || '').toLowerCase();
      return desc.includes('dividend') || purp.includes('dividend');
    }).length,
    results: meetings.filter(m => {
      const desc = (m.bm_desc || '').toLowerCase();
      const purp = (m.bm_purpose || '').toLowerCase();
      return desc.includes('results') || desc.includes('financials') || purp.includes('results') || purp.includes('financial');
    }).length,
    watchlist: meetings.filter(m => watchlist.includes(m.bm_symbol)).length,
  };

  const getPurposeClass = (m) => {
    const desc = (m.bm_desc || '').toLowerCase();
    const purp = (m.bm_purpose || '').toLowerCase();
    if (desc.includes('dividend') || purp.includes('dividend')) return 'dividend';
    if (desc.includes('results') || desc.includes('financials') || purp.includes('results')) return 'results';
    return '';
  };

  const getPurposeShortLabel = (m) => {
    const desc = (m.bm_desc || '').toLowerCase();
    const purp = (m.bm_purpose || '').toLowerCase();
    if (desc.includes('dividend') || purp.includes('dividend')) return 'Dividend';
    if (desc.includes('results') || desc.includes('financials') || purp.includes('results')) return 'Results';
    if (desc.includes('raise') || desc.includes('raising') || purp.includes('fund')) return 'Fund Raise';
    if (desc.includes('buyback') || purp.includes('buyback')) return 'Buyback';
    if (desc.includes('split') || desc.includes('bonus') || purp.includes('split') || purp.includes('bonus')) return 'Split/Bonus';
    return 'General';
  };

  return (
    <div className="dashboard">
      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card primary">
          <div className="stat-info">
            <span className="stat-label">Total Meetings</span>
            <span className="stat-value">{stats.total}</span>
          </div>
          <div className="stat-icon">
            <Calendar size={24} />
          </div>
        </div>

        <div className="stat-card dividend">
          <div className="stat-info">
            <span className="stat-label">Dividend Meetings</span>
            <span className="stat-value">{stats.dividend}</span>
          </div>
          <div className="stat-icon">
            <Award size={24} />
          </div>
        </div>

        <div className="stat-card results">
          <div className="stat-info">
            <span className="stat-label">Financial Results</span>
            <span className="stat-value">{stats.results}</span>
          </div>
          <div className="stat-icon">
            <BarChart2 size={24} />
          </div>
        </div>

        <div className="stat-card watchlist-stat">
          <div className="stat-info">
            <span className="stat-label">Watched Meetings</span>
            <span className="stat-value">{stats.watchlist}</span>
          </div>
          <div className="stat-icon">
            <Star size={24} />
          </div>
        </div>
      </div>

      {/* Today and Tomorrow Sections */}
      <div className="dashboard-sections">
        {/* Today's Meetings */}
        <div className="section-panel">
          <div className="panel-header">
            <h3 className="panel-title">
              <Clock size={18} className="notification-icon" />
              Scheduled Today
            </h3>
            <span className="badge-count">{todayMeetings.length}</span>
          </div>
          
          <div className="quick-list">
            {todayMeetings.length > 0 ? (
              todayMeetings.slice(0, 10).map((m, idx) => (
                <div key={idx} className="quick-card" onClick={() => onViewMeeting(m)}>
                  <div className="quick-meta">
                    <span className="quick-symbol">{m.bm_symbol}</span>
                    <span className="quick-name">{m.sm_name}</span>
                    <span className={`quick-purpose ${getPurposeClass(m)}`}>
                      {getPurposeShortLabel(m)}
                    </span>
                  </div>
                  <div className="quick-date-col">
                    <ChevronRight size={16} />
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">
                <FileText size={32} />
                <p>No meetings scheduled for today.</p>
                <button className="btn btn-secondary btn-sm" onClick={() => onTabChange('explorer')}>
                  Explore Future Meetings
                </button>
              </div>
            )}
            {todayMeetings.length > 10 && (
              <button className="btn btn-secondary" onClick={() => onTabChange('explorer')}>
                View all {todayMeetings.length} meetings
              </button>
            )}
          </div>
        </div>

        {/* Tomorrow's Meetings */}
        <div className="section-panel">
          <div className="panel-header">
            <h3 className="panel-title">
              <Calendar size={18} />
              Scheduled Tomorrow
            </h3>
            <span className="badge-count">{tomorrowMeetings.length}</span>
          </div>
          
          <div className="quick-list">
            {tomorrowMeetings.length > 0 ? (
              tomorrowMeetings.slice(0, 10).map((m, idx) => (
                <div key={idx} className="quick-card" onClick={() => onViewMeeting(m)}>
                  <div className="quick-meta">
                    <span className="quick-symbol">{m.bm_symbol}</span>
                    <span className="quick-name">{m.sm_name}</span>
                    <span className={`quick-purpose ${getPurposeClass(m)}`}>
                      {getPurposeShortLabel(m)}
                    </span>
                  </div>
                  <div className="quick-date-col">
                    <ChevronRight size={16} />
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">
                <FileText size={32} />
                <p>No meetings scheduled for tomorrow.</p>
                <button className="btn btn-secondary btn-sm" onClick={() => onTabChange('explorer')}>
                  Search All
                </button>
              </div>
            )}
            {tomorrowMeetings.length > 10 && (
              <button className="btn btn-secondary" onClick={() => onTabChange('explorer')}>
                View all {tomorrowMeetings.length} meetings
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
