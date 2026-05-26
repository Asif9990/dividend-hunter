import React from 'react';
import { Search, Filter, Calendar } from 'lucide-react';

function MeetingFilters({ 
  search, setSearch, 
  purpose, setPurpose, 
  fromDate, setFromDate, 
  toDate, setToDate,
  watchedOnly, setWatchedOnly,
  hasNotesOnly, setHasNotesOnly
}) {
  
  const handleClearFilters = () => {
    setSearch('');
    setPurpose('All');
    setFromDate('');
    setToDate('');
    setWatchedOnly(false);
    setHasNotesOnly(false);
  };

  return (
    <div className="filter-bar">
      <div className="search-input-container">
        <Search size={18} className="search-icon" />
        <input
          type="text"
          placeholder="Search by Symbol or Company Name..."
          className="search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="filter-group">
        <label className="filter-label">Purpose</label>
        <select 
          className="filter-select" 
          value={purpose} 
          onChange={(e) => setPurpose(e.target.value)}
        >
          <option value="All">All Purposes</option>
          <option value="results">Financial Results</option>
          <option value="dividend">Dividends</option>
          <option value="fund raising">Fund Raising</option>
          <option value="buyback">Buyback</option>
          <option value="split/bonus">Stock Split / Bonus</option>
          <option value="m&a">Mergers & Acquisitions</option>
        </select>
      </div>

      <div className="filter-group">
        <label className="filter-label">From Date</label>
        <input
          type="date"
          className="date-input"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
        />
      </div>

      <div className="filter-group">
        <label className="filter-label">To Date</label>
        <input
          type="date"
          className="date-input"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
        />
      </div>

      <div className="filter-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem', marginTop: '1rem' }}>
        <label className="reminder-checkbox-container">
          <input
            type="checkbox"
            checked={watchedOnly}
            onChange={(e) => setWatchedOnly(e.target.checked)}
          />
          Watchlist Only
        </label>
      </div>

      <div className="filter-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem', marginTop: '1rem', marginLeft: '0.5rem' }}>
        <label className="reminder-checkbox-container">
          <input
            type="checkbox"
            checked={hasNotesOnly}
            onChange={(e) => setHasNotesOnly(e.target.checked)}
          />
          With My Notes/Reminders
        </label>
      </div>

      <button 
        className="btn btn-secondary" 
        onClick={handleClearFilters}
        style={{ marginLeft: 'auto', padding: '0.65rem 1rem' }}
      >
        Reset Filters
      </button>
    </div>
  );
}

export default MeetingFilters;
