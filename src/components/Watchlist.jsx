import React, { useMemo, useState } from 'react';
import { Star, Bell, BellOff, MessageSquare, Trash2, Calendar, FileText, ChevronRight } from 'lucide-react';

function Watchlist({ meetings, watchlist, notes, onToggleWatchlist, onViewMeeting, onUpdateNotes }) {
  const [activeSubTab, setActiveSubTab] = useState('companies'); // 'companies' or 'notes'

  // Map meetings to watched symbols
  const watchedMeetings = useMemo(() => {
    return meetings.filter(m => watchlist.includes(m.bm_symbol));
  }, [meetings, watchlist]);

  // Aggregate watchlist companies with their meeting counts
  const watchlistStats = useMemo(() => {
    const list = [];
    watchlist.forEach(symbol => {
      // Find company name from meetings list (if available)
      const matchingMeeting = meetings.find(m => m.bm_symbol === symbol);
      const companyName = matchingMeeting ? matchingMeeting.sm_name : `${symbol} Limited`;
      const industry = matchingMeeting ? matchingMeeting.sm_indusrty : 'Unknown';
      
      const symbolMeetings = meetings.filter(m => m.bm_symbol === symbol);
      const upcomingCount = symbolMeetings.filter(m => new Date(m.bm_date) >= new Date()).length;

      list.push({
        symbol,
        companyName,
        industry,
        totalMeetings: symbolMeetings.length,
        upcomingCount
      });
    });
    return list;
  }, [meetings, watchlist]);

  // Retrieve all meetings that have notes or reminders set
  const notedMeetingsList = useMemo(() => {
    const list = [];
    Object.entries(notes).forEach(([key, value]) => {
      // key is `${symbol}_${date}`
      const [symbol, ...dateParts] = key.split('_');
      const dateStr = dateParts.join('_');
      
      const meeting = meetings.find(m => m.bm_symbol === symbol && m.bm_date === dateStr);
      if (meeting) {
        list.push({
          meeting,
          ...value,
          meetingId: key
        });
      }
    });
    return list;
  }, [meetings, notes]);

  const handleDeleteNote = (meetingId) => {
    onUpdateNotes(meetingId, '', false); // clearing note and reminder
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'fadeIn 0.3s' }}>
      
      <div className="tabs-navigation" style={{ borderBottom: 'none' }}>
        <button 
          className={`tab-btn ${activeSubTab === 'companies' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('companies')}
        >
          <Star size={16} /> Tracked Companies ({watchlist.length})
        </button>
        <button 
          className={`tab-btn ${activeSubTab === 'notes' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('notes')}
        >
          <MessageSquare size={16} /> My Notes & Reminders ({notedMeetingsList.length})
        </button>
      </div>

      {activeSubTab === 'companies' ? (
        watchlistStats.length > 0 ? (
          <div className="watchlist-grid">
            {watchlistStats.map((company, index) => (
              <div key={index} className="watchlist-card">
                <div className="watchlist-card-header">
                  <span className="watchlist-symbol">{company.symbol}</span>
                  <button 
                    className="btn-icon" 
                    onClick={() => onToggleWatchlist(company.symbol)}
                    style={{ color: 'hsl(var(--danger))' }}
                    title="Remove from Watchlist"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0.2rem 0' }}>{company.companyName}</h4>
                <p style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))', marginBottom: '0.5rem' }}>{company.industry}</p>

                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid hsl(var(--border))', paddingTop: '0.75rem', marginTop: 'auto' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>Upcoming Meetings</span>
                    <span style={{ fontSize: '1.1rem', fontWeight: 700, color: company.upcomingCount > 0 ? 'hsl(var(--success))' : 'hsl(var(--text-muted))' }}>
                      {company.upcomingCount}
                    </span>
                  </div>
                  
                  <button 
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                    onClick={() => {
                      // Filter explorer view for this symbol, or show their meetings
                      const match = meetings.find(m => m.bm_symbol === company.symbol);
                      if (match) onViewMeeting(match);
                    }}
                  >
                    View Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state" style={{ padding: '4rem 2rem' }}>
            <Star size={48} style={{ color: 'hsl(var(--text-muted))' }} />
            <h4 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Your Watchlist is empty</h4>
            <p>Add companies to your watchlist using the star icon on meeting cards to monitor them.</p>
          </div>
        )
      ) : (
        /* Notes Tab */
        notedMeetingsList.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {notedMeetingsList.map((item, idx) => (
              <div key={idx} className="quick-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '0.85rem', cursor: 'default' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span className="quick-symbol">{item.meeting.bm_symbol}</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'hsl(var(--text-muted))' }}>
                      <Calendar size={14} /> {item.meeting.bm_date}
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {item.reminder ? (
                      <span className="sync-badge" style={{ color: 'hsl(var(--warning))', background: 'hsl(var(--warning-muted))', border: '1px solid hsl(var(--warning) / 0.2)' }}>
                        <Bell size={12} /> Reminder Active
                      </span>
                    ) : (
                      <span className="sync-badge" style={{ color: 'hsl(var(--text-muted))', background: 'hsl(var(--border))' }}>
                        <BellOff size={12} /> No Alert
                      </span>
                    )}
                    <button 
                      className="btn-icon" 
                      onClick={() => onViewMeeting(item.meeting)}
                      title="View Meeting Details"
                    >
                      <ChevronRight size={16} />
                    </button>
                    <button 
                      className="btn-icon" 
                      onClick={() => handleDeleteNote(item.meetingId)}
                      style={{ color: 'hsl(var(--danger))' }}
                      title="Delete Note"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {item.note && (
                  <div style={{ background: 'hsl(var(--bg-app))', padding: '0.75rem', borderRadius: '6px', border: '1px solid hsl(var(--border))', fontSize: '0.85rem', fontStyle: 'italic', color: 'hsl(var(--text-secondary))' }}>
                    "{item.note}"
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state" style={{ padding: '4rem 2rem' }}>
            <MessageSquare size={48} style={{ color: 'hsl(var(--text-muted))' }} />
            <h4 style={{ fontSize: '1.1rem', fontWeight: 600 }}>No custom notes yet</h4>
            <p>Select any meeting card and write custom notes or toggle reminders in the details drawer.</p>
          </div>
        )
      )}

    </div>
  );
}

export default Watchlist;
