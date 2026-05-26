import React, { useState } from 'react';
import { Star, Calendar as CalendarIcon, ExternalLink, MessageSquare, AlertCircle } from 'lucide-react';

function MeetingList({ meetings, watchlist, notes, onToggleWatchlist, onViewMeeting }) {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Classify meeting purposes for visual indicators
  const getPurposeClass = (m) => {
    const desc = (m.bm_desc || '').toLowerCase();
    const purp = (m.bm_purpose || '').toLowerCase();
    if (desc.includes('dividend') || purp.includes('dividend')) return 'dividend';
    if (desc.includes('results') || desc.includes('financials') || purp.includes('results') || purp.includes('financial')) return 'results';
    if (desc.includes('raise') || desc.includes('raising') || purp.includes('fund')) return 'fund';
    return '';
  };

  const getPurposeLabel = (m) => {
    const desc = (m.bm_desc || '').toLowerCase();
    const purp = (m.bm_purpose || '').toLowerCase();
    if (desc.includes('dividend') || purp.includes('dividend')) return 'Dividend';
    if (desc.includes('results') || desc.includes('financials') || purp.includes('results') || purp.includes('financial')) return 'Results';
    if (desc.includes('raise') || desc.includes('raising') || purp.includes('fund')) return 'Fund Raise';
    if (desc.includes('buyback') || purp.includes('buyback')) return 'Buyback';
    if (desc.includes('split') || desc.includes('bonus') || purp.includes('split') || purp.includes('bonus')) return 'Split/Bonus';
    if (desc.includes('merger') || desc.includes('acquisition') || desc.includes('joint venture')) return 'M&A';
    return 'Corporate';
  };

  // Pagination logic
  const totalItems = meetings.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  
  // Reset page if it exceeds total pages
  const activePage = Math.min(currentPage, totalPages || 1);
  const startIndex = (activePage - 1) * itemsPerPage;
  const paginatedMeetings = meetings.slice(startIndex, startIndex + itemsPerPage);

  const handlePrevPage = () => {
    if (activePage > 1) setCurrentPage(activePage - 1);
  };

  const handleNextPage = () => {
    if (activePage < totalPages) setCurrentPage(activePage + 1);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {totalItems > 0 ? (
        <>
          <div className="meetings-grid">
            {paginatedMeetings.map((m, index) => {
              const isWatched = watchlist.includes(m.bm_symbol);
              const meetingId = `${m.bm_symbol}_${m.bm_date}`;
              const hasNotes = notes[meetingId] && (notes[meetingId].note || notes[meetingId].reminder);
              
              return (
                <div key={index} className="meeting-card">
                  <div className="card-header-main">
                    <div className="card-title-group">
                      <span className="card-symbol">{m.bm_symbol}</span>
                      <span className="card-name" title={m.sm_name}>{m.sm_name}</span>
                    </div>
                    <button 
                      className={`watchlist-toggle-btn ${isWatched ? 'active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWatchlist(m.bm_symbol);
                      }}
                      title={isWatched ? "Remove from watchlist" : "Add to watchlist"}
                    >
                      <Star size={18} fill={isWatched ? "currentColor" : "none"} />
                    </button>
                  </div>

                  <div className="card-desc">
                    {m.bm_desc || "No detailed description provided."}
                  </div>

                  <div className="card-meta-tags">
                    <span className={`card-tag purpose-tag ${getPurposeClass(m)}`}>
                      {getPurposeLabel(m)}
                    </span>
                    {m.sm_indusrty && m.sm_indusrty !== '-' && (
                      <span className="card-tag industry-tag">
                        {m.sm_indusrty}
                      </span>
                    )}
                    {hasNotes && (
                      <span className="card-tag notes-tag" style={{ color: 'hsl(var(--warning))', background: 'hsl(var(--warning-muted))' }}>
                        <MessageSquare size={12} />
                        Has Note
                      </span>
                    )}
                  </div>

                  <div className="card-footer">
                    <div className="card-date-info">
                      <CalendarIcon className="date-icon" />
                      <span className="card-date-value">{m.bm_date}</span>
                    </div>

                    <button 
                      className="card-action-link"
                      onClick={() => onViewMeeting(m)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                    >
                      Details <ExternalLink size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button 
                className="btn btn-secondary" 
                onClick={handlePrevPage} 
                disabled={activePage === 1}
              >
                Previous
              </button>
              <span className="page-info">
                Page <strong>{activePage}</strong> of <strong>{totalPages}</strong> ({totalItems} total meetings)
              </span>
              <button 
                className="btn btn-secondary" 
                onClick={handleNextPage} 
                disabled={activePage === totalPages}
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state" style={{ padding: '4rem 2rem' }}>
          <AlertCircle size={48} style={{ color: 'hsl(var(--text-muted))' }} />
          <h4 style={{ fontSize: '1.2rem', fontWeight: 600 }}>No board meetings found</h4>
          <p>Try clearing filters or search for another company.</p>
        </div>
      )}
    </div>
  );
}

export default MeetingList;
