import React, { useState, useEffect } from 'react';
import { X, Calendar, FileText, Download, Star, ExternalLink, Bell, Save } from 'lucide-react';

function MeetingDrawer({ meeting, isOpen, onClose, watchlist, notes, onToggleWatchlist, onUpdateNotes }) {
  const [noteText, setNoteText] = useState('');
  const [isReminderSet, setIsReminderSet] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');

  const meetingId = meeting ? `${meeting.bm_symbol}_${meeting.bm_date}` : '';

  // Load existing notes & reminders
  useEffect(() => {
    if (meetingId && notes[meetingId]) {
      setNoteText(notes[meetingId].note || '');
      setIsReminderSet(!!notes[meetingId].reminder);
    } else {
      setNoteText('');
      setIsReminderSet(false);
    }
    setSaveStatus('');
  }, [meeting, notes]);

  if (!isOpen || !meeting) return null;

  const isWatched = watchlist.includes(meeting.bm_symbol);

  const handleSaveNotes = async () => {
    setSaveStatus('Saving...');
    try {
      await onUpdateNotes(meetingId, noteText, isReminderSet);
      setSaveStatus('Saved!');
      setTimeout(() => setSaveStatus(''), 2000);
    } catch (e) {
      setSaveStatus('Save Failed');
    }
  };

  // Generate and download ICS file
  const downloadIcsFile = () => {
    const title = `Board Meeting: ${meeting.bm_symbol}`;
    const cleanDesc = (meeting.bm_desc || '')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;')
      .replace(/\r?\n/g, '\\n');
    
    // Parse meeting date
    // meetings typically have date format like "22-Jul-2026"
    const date = new Date(meeting.bm_date);
    if (isNaN(date.getTime())) {
      alert("Invalid meeting date. Cannot export calendar event.");
      return;
    }

    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');

    // Create ics content
    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//India Board Meetings Tracker//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${meeting.bm_symbol}_${y}${m}${d}_boardmeeting@indiameetingtracker`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART;VALUE=DATE:${y}${m}${d}`, // All-day event
      `SUMMARY:${title} (${meeting.bm_purpose.split(' ')[0]})`,
      `DESCRIPTION:Company: ${meeting.sm_name}\\nISIN: ${meeting.sm_isin}\\n\\nAnnouncement Details:\\n${cleanDesc}`,
      `LOCATION:India`,
      'STATUS:CONFIRMED',
      'SEQUENCE:0',
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${meeting.bm_symbol}_BoardMeeting_${d}-${m}-${y}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        
        {/* Drawer Header */}
        <div className="drawer-header">
          <span className="drawer-title">Board Meeting Details</span>
          <button className="btn-icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="drawer-body">
          
          {/* Company Main Info Card */}
          <div className="drawer-company-info">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span className="drawer-symbol">{meeting.bm_symbol}</span>
              <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>{meeting.sm_name}</h4>
              <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))' }}>ISIN: {meeting.sm_isin}</span>
            </div>
            
            <button 
              className={`btn btn-secondary ${isWatched ? 'active' : ''}`}
              onClick={() => onToggleWatchlist(meeting.bm_symbol)}
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', borderColor: isWatched ? 'hsl(var(--warning))' : '' }}
            >
              <Star size={14} fill={isWatched ? "hsl(var(--warning))" : "none"} style={{ color: isWatched ? 'hsl(var(--warning))' : 'currentColor', marginRight: '0.25rem' }} />
              {isWatched ? 'Watching' : 'Watch'}
            </button>
          </div>

          {/* Details Section */}
          <div className="drawer-section">
            <span className="drawer-section-title">Schedule</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.95rem', fontWeight: 600 }}>
              <Calendar size={16} style={{ color: 'hsl(var(--primary))' }} />
              Date: <span style={{ color: 'hsl(var(--primary))' }}>{meeting.bm_date}</span>
            </div>
            {meeting.bm_timestamp && (
              <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>
                Filing Date: {meeting.bm_timestamp}
              </span>
            )}
          </div>

          <div className="drawer-section">
            <span className="drawer-section-title">Meeting Purpose</span>
            <p style={{ fontWeight: 600, fontSize: '0.95rem' }}>{meeting.bm_purpose}</p>
          </div>

          <div className="drawer-section">
            <span className="drawer-section-title">Filing Description</span>
            <p style={{ fontSize: '0.9rem', color: 'hsl(var(--text-secondary))', lineHeight: 1.5, background: 'hsl(var(--bg-app))', padding: '0.75rem', borderRadius: '8px', border: '1px solid hsl(var(--border))' }}>
              {meeting.bm_desc}
            </p>
          </div>

          {meeting.sm_indusrty && meeting.sm_indusrty !== '-' && (
            <div className="drawer-section">
              <span className="drawer-section-title">Industry Sector</span>
              <span className="card-tag" style={{ alignSelf: 'flex-start' }}>{meeting.sm_indusrty}</span>
            </div>
          )}

          {/* Filing Link */}
          {meeting.attachment && (
            <div className="drawer-section">
              <span className="drawer-section-title">Official Exchange filing</span>
              <a 
                href={meeting.attachment} 
                target="_blank" 
                rel="noreferrer" 
                className="drawer-pdf-link"
              >
                <FileText size={16} /> View PDF Filing Link <ExternalLink size={14} />
              </a>
            </div>
          )}

          {/* Custom Notes & Reminder form */}
          <div className="drawer-section" style={{ borderTop: '1px solid hsl(var(--border))', paddingTop: '1.25rem' }}>
            <span className="drawer-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Save size={14} /> My Notes & Reminder
            </span>
            
            <textarea
              className="note-textarea"
              placeholder="Type any custom notes or key parameters here (e.g. Dividend expectations, acquisition targets...)"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />

            <label className="reminder-checkbox-container" style={{ marginTop: '0.5rem' }}>
              <input
                type="checkbox"
                checked={isReminderSet}
                onChange={(e) => setIsReminderSet(e.target.checked)}
              />
              <Bell size={14} style={{ color: isReminderSet ? 'hsl(var(--warning))' : 'hsl(var(--text-muted))' }} />
              Flag for reminder (Will show active indicator)
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem' }}>
              <button className="btn btn-primary" onClick={handleSaveNotes} style={{ flex: 1 }}>
                Save Settings
              </button>
              {saveStatus && (
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: saveStatus.includes('Saved') ? 'hsl(var(--success))' : 'hsl(var(--text-muted))' }}>
                  {saveStatus}
                </span>
              )}
            </div>
          </div>

        </div>

        {/* Drawer Footer */}
        <div className="drawer-footer">
          <button className="btn btn-secondary" onClick={downloadIcsFile} style={{ flex: 1 }}>
            <Download size={16} /> Export to Calendar (.ics)
          </button>
        </div>

      </div>
    </div>
  );
}

export default MeetingDrawer;
