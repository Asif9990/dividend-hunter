import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';

function CalendarView({ meetings, onViewMeeting }) {
  const [currentDate, setCurrentDate] = useState(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  // Month names for rendering
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // Helper to parse NSE date ("22-Jul-2026") into YYYY-MM-DD
  const getNseDateKey = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Group meetings by date key for O(1) cell lookup
  const meetingsByDate = useMemo(() => {
    const map = {};
    meetings.forEach(m => {
      const key = getNseDateKey(m.bm_date);
      if (key) {
        if (!map[key]) map[key] = [];
        map[key].push(m);
      }
    });
    return map;
  }, [meetings]);

  // Navigate months
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Generate calendar days
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 (Sun) to 6 (Sat)
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const totalDaysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    // Previous month filler days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const prevDay = totalDaysInPrevMonth - i;
      const prevMonthDate = new Date(year, month - 1, prevDay);
      const dateKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}-${String(prevMonthDate.getDate()).padStart(2, '0')}`;
      days.push({
        dayNumber: prevDay,
        isOutside: true,
        dateKey,
        dateObj: prevMonthDate
      });
    }

    // Current month days
    for (let i = 1; i <= totalDaysInMonth; i++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      days.push({
        dayNumber: i,
        isOutside: false,
        dateKey,
        dateObj: new Date(year, month, i)
      });
    }

    // Next month filler days (fill up to 42 cells total: 6 weeks)
    const remainingCells = 42 - days.length;
    for (let i = 1; i <= remainingCells; i++) {
      const nextMonthDate = new Date(year, month + 1, i);
      const dateKey = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, '0')}-${String(nextMonthDate.getDate()).padStart(2, '0')}`;
      days.push({
        dayNumber: i,
        isOutside: true,
        dateKey,
        dateObj: nextMonthDate
      });
    }

    return days;
  }, [year, month]);

  const todayKey = useMemo(() => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  }, []);

  const getPurposeClass = (m) => {
    const desc = (m.bm_desc || '').toLowerCase();
    const purp = (m.bm_purpose || '').toLowerCase();
    if (desc.includes('dividend') || purp.includes('dividend')) return 'dividend';
    if (desc.includes('results') || desc.includes('financials') || purp.includes('results') || purp.includes('financial')) return 'results';
    if (desc.includes('raise') || desc.includes('raising') || purp.includes('fund')) return 'fund';
    return '';
  };

  return (
    <div className="calendar-container">
      <div className="calendar-header">
        <h3 className="calendar-month-title">
          {monthNames[month]} {year}
        </h3>
        <div className="calendar-nav-buttons">
          <button className="btn btn-secondary btn-icon" onClick={handlePrevMonth}>
            <ChevronLeft size={18} />
          </button>
          <button className="btn btn-secondary btn-icon" onClick={handleNextMonth}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="calendar-weekdays-grid">
        <div>Sun</div>
        <div>Mon</div>
        <div>Tue</div>
        <div>Wed</div>
        <div>Thu</div>
        <div>Fri</div>
        <div>Sat</div>
      </div>

      <div className="calendar-days-grid">
        {calendarDays.map((cell, idx) => {
          const isToday = cell.dateKey === todayKey;
          const dayMeetings = meetingsByDate[cell.dateKey] || [];
          
          return (
            <div 
              key={idx} 
              className={`calendar-day-cell ${cell.isOutside ? 'outside' : ''} ${isToday ? 'today' : ''}`}
            >
              <span className="calendar-day-number">{cell.dayNumber}</span>
              
              <div className="calendar-meetings-list">
                {dayMeetings.map((m, mIdx) => (
                  <div 
                    key={mIdx} 
                    className={`calendar-meet-dot ${getPurposeClass(m)}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewMeeting(m);
                    }}
                    title={`${m.bm_symbol}: ${m.bm_purpose}`}
                  >
                    <strong>{m.bm_symbol}</strong>: {m.bm_purpose.split(' ')[0]}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      
      <div style={{ display: 'flex', gap: '1.5rem', marginTop: '1.25rem', justifyContent: 'center' }}>
        <div className="legend-item" style={{ fontSize: '0.8rem' }}>
          <span className="legend-color" style={{ background: 'hsl(var(--success))' }}></span>
          Dividend Meetings
        </div>
        <div className="legend-item" style={{ fontSize: '0.8rem' }}>
          <span className="legend-color" style={{ background: 'hsl(var(--info))' }}></span>
          Financial Results
        </div>
        <div className="legend-item" style={{ fontSize: '0.8rem' }}>
          <span className="legend-color" style={{ background: 'hsl(var(--warning))' }}></span>
          Fund Raising / Corporate Actions
        </div>
        <div className="legend-item" style={{ fontSize: '0.8rem' }}>
          <span className="legend-color" style={{ background: 'hsl(var(--border))' }}></span>
          Other Meetings
        </div>
      </div>
    </div>
  );
}

export default CalendarView;
