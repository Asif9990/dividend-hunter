import React, { useMemo, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, Calendar, ExternalLink } from 'lucide-react';

function NotificationCenter({ meetings, watchlist, onViewMeeting }) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Identify upcoming watched meetings (next 3 days)
  const alerts = useMemo(() => {
    if (watchlist.length === 0) return [];
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(today.getDate() + 3);
    threeDaysFromNow.setHours(23, 59, 59, 999);

    return meetings
      .filter(m => {
        if (!watchlist.includes(m.bm_symbol)) return false;
        const meetDate = new Date(m.bm_date);
        return meetDate >= today && meetDate <= threeDaysFromNow;
      })
      .map(m => {
        const meetDate = new Date(m.bm_date);
        const diffTime = Math.abs(meetDate - today);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let dueLabel = '';
        if (diffDays === 0) dueLabel = 'today';
        else if (diffDays === 1) dueLabel = 'tomorrow';
        else dueLabel = `in ${diffDays} days`;

        return {
          meeting: m,
          dueLabel,
          days: diffDays
        };
      })
      .sort((a, b) => a.days - b.days);
  }, [meetings, watchlist]);

  if (alerts.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
      <div className="notification-banner">
        <div className="notification-banner-content">
          <Bell size={18} className="notification-icon" />
          <span className="notification-text">
            Attention: You have <strong>{alerts.length}</strong> upcoming board meeting{alerts.length > 1 ? 's' : ''} for watched companies in the next 3 days!
          </span>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button 
            className="btn btn-secondary btn-sm" 
            onClick={() => setIsExpanded(!isExpanded)}
            style={{ padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.8rem' }}
          >
            {isExpanded ? (
              <>Hide <ChevronUp size={14} /></>
            ) : (
              <>Details <ChevronDown size={14} /></>
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div 
          className="section-panel" 
          style={{ 
            animation: 'fadeIn 0.2s ease-out', 
            background: 'hsl(var(--bg-card))', 
            borderColor: 'hsl(var(--primary) / 0.3)',
            marginBottom: '1rem'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {alerts.map((alert, idx) => (
              <div 
                key={idx} 
                className="quick-card" 
                style={{ background: 'hsl(var(--bg-app))' }}
                onClick={() => onViewMeeting(alert.meeting)}
              >
                <div className="quick-meta">
                  <span className="quick-symbol">{alert.meeting.bm_symbol}</span>
                  <span className="quick-name">{alert.meeting.sm_name}</span>
                  <span className="sync-badge" style={{ color: 'hsl(var(--danger))', background: 'hsl(var(--danger-muted))', border: '1px solid hsl(var(--danger) / 0.2)', fontSize: '0.7rem' }}>
                    Meeting {alert.dueLabel}
                  </span>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                  <Calendar size={14} />
                  <span>{alert.meeting.bm_date}</span>
                  <ExternalLink size={12} style={{ color: 'hsl(var(--primary))', marginLeft: '0.5rem' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationCenter;
