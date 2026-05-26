import React, { useState, useEffect } from 'react';
import { Bot, Send, Save, BookOpen, AlertCircle, CheckCircle, RefreshCw, HelpCircle, Bell } from 'lucide-react';

function TelegramAgent() {
  const [config, setConfig] = useState({
    enabled: false,
    botToken: '',
    chatId: '',
    onlyDividends: true,
    alertsLog: []
  });
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [message, setMessage] = useState('');
  const [showInstructions, setShowInstructions] = useState(true);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/telegram');
      if (response.ok) {
        const data = await response.json();
        setConfig(data);
      }
    } catch (e) {
      console.error('Failed to load telegram config:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      if (response.ok) {
        const data = await response.json();
        setConfig(data.config);
        setMessage('Settings saved successfully!');
      } else {
        setMessage('Failed to save settings.');
      }
    } catch (e) {
      setMessage('Error saving settings.');
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(''), 4000);
    }
  };

  const handleTest = async () => {
    if (!config.botToken || !config.chatId) {
      alert('Please fill in both Bot Token and Chat ID to run a test.');
      return;
    }
    setTesting(true);
    setMessage('Sending test alert (TCS Research Report)...');
    try {
      const response = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botToken: config.botToken,
          chatId: config.chatId
        })
      });
      if (response.ok) {
        setMessage('Test message and PDF report sent to your Telegram!');
        // Reload logs
        fetchConfig();
      } else {
        const errData = await response.json();
        setMessage(`Test failed: ${errData.error || 'Server error'}`);
      }
    } catch (e) {
      setMessage('Error sending test message.');
    } finally {
      setTesting(false);
      setTimeout(() => setMessage(''), 5000);
    }
  };

  const handleTriggerPoll = async () => {
    setTriggering(true);
    setMessage('Forcing RSS check and processing alerts...');
    try {
      const response = await fetch('/api/telegram/trigger', { method: 'POST' });
      if (response.ok) {
        setMessage('Filing check completed successfully.');
        await fetchConfig();
      } else {
        setMessage('Filing check failed.');
      }
    } catch (e) {
      setMessage('Error forcing check.');
    } finally {
      setTriggering(false);
      setTimeout(() => setMessage(''), 4000);
    }
  };

  return (
    <div className="dashboard" style={{ animation: 'fadeIn 0.3s ease-out' }}>
      
      {/* Notifications and messages banner */}
      {message && (
        <div className="notification-banner" style={{ borderColor: 'hsl(var(--primary) / 0.3)' }}>
          <div className="notification-banner-content">
            <Bell size={18} className="notification-icon" />
            <span className="notification-text">{message}</span>
          </div>
        </div>
      )}

      <div className="dashboard-sections" style={{ gridTemplateColumns: '1.2fr 1fr' }}>
        
        {/* Settings Card */}
        <div className="section-panel">
          <div className="panel-header">
            <h3 className="panel-title">
              <Bot size={20} style={{ color: 'hsl(var(--primary))' }} />
              Telegram Agent Configuration
            </h3>
          </div>

          {loading ? (
            <div className="empty-state" style={{ height: '200px', border: 'none' }}>
              <RefreshCw size={24} className="spinning" />
              <p>Loading configurations...</p>
            </div>
          ) : (
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              <label className="reminder-checkbox-container" style={{ fontSize: '1.05rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                />
                Enable Telegram Notifications
              </label>

              <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label className="filter-label">Telegram Bot Token</label>
                <input
                  type="text"
                  placeholder="e.g. 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                  className="search-input"
                  style={{ paddingLeft: '1rem' }}
                  value={config.botToken}
                  onChange={(e) => setConfig({ ...config, botToken: e.target.value })}
                />
              </div>

              <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label className="filter-label">Telegram Chat ID</label>
                <input
                  type="text"
                  placeholder="e.g. 987654321 or @your_channel_username"
                  className="search-input"
                  style={{ paddingLeft: '1rem' }}
                  value={config.chatId}
                  onChange={(e) => setConfig({ ...config, chatId: e.target.value })}
                />
              </div>

              <label className="reminder-checkbox-container" style={{ fontSize: '0.95rem' }}>
                <input
                  type="checkbox"
                  checked={config.onlyDividends}
                  onChange={(e) => setConfig({ ...config, onlyDividends: e.target.checked })}
                />
                Only alert on Dividend Announcements (recommended)
              </label>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1.5 }} disabled={saving}>
                  <Save size={16} /> {saving ? 'Saving...' : 'Save Settings'}
                </button>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={handleTest} disabled={testing}>
                  <Send size={16} /> {testing ? 'Testing...' : 'Send Test'}
                </button>
                <button type="button" className="btn btn-secondary btn-icon" onClick={handleTriggerPoll} title="Check RSS Feed Now" disabled={triggering}>
                  <RefreshCw size={16} className={triggering ? 'spinning' : ''} />
                </button>
              </div>

            </form>
          )}
        </div>

        {/* Setup Instructions Collapsible Card */}
        <div className="section-panel" style={{ background: 'hsl(var(--bg-app))' }}>
          <div className="panel-header" style={{ cursor: 'pointer' }} onClick={() => setShowInstructions(!showInstructions)}>
            <h3 className="panel-title">
              <BookOpen size={18} style={{ color: 'hsl(var(--info))' }} />
              Setup Instructions
            </h3>
            <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-muted))' }}>
              {showInstructions ? 'Hide' : 'Show'}
            </span>
          </div>

          {showInstructions && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem', lineHeight: 1.5, color: 'hsl(var(--text-secondary))' }}>
              <div>
                <strong style={{ color: 'hsl(var(--text-primary))' }}>Step 1: Create a Telegram Bot</strong>
                <ol style={{ paddingLeft: '1.25rem', marginTop: '0.25rem' }}>
                  <li>Search for <a href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a> on Telegram.</li>
                  <li>Send the command <code>/newbot</code>.</li>
                  <li>Give your bot a name and a username.</li>
                  <li>Copy the generated HTTP API **Bot Token** and paste it in the form.</li>
                </ol>
              </div>

              <div>
                <strong style={{ color: 'hsl(var(--text-primary))' }}>Step 2: Obtain your Chat ID</strong>
                <ol style={{ paddingLeft: '1.25rem', marginTop: '0.25rem' }}>
                  <li>Open a chat with your new bot and send it the <code>/start</code> message.</li>
                  <li>Search for <a href="https://t.me/userinfobot" target="_blank" rel="noreferrer">@userinfobot</a> or <a href="https://t.me/RawDataBot" target="_blank" rel="noreferrer">@RawDataBot</a> on Telegram.</li>
                  <li>Start the bot. It will reply with your personal numerical **Chat ID** (e.g. <code>987654321</code>).</li>
                  <li>Paste this Chat ID in the form.</li>
                </ol>
              </div>

              <div style={{ padding: '0.75rem', background: 'hsl(var(--bg-card))', borderLeft: '3px solid hsl(var(--info))', borderRadius: '4px' }}>
                <p style={{ fontSize: '0.8rem' }}>
                  💡 <strong>Tip:</strong> If you want alerts in a group or channel, add your bot to the group as an admin, retrieve the group Chat ID (starts with a minus sign, e.g. <code>-10012345678</code>), and enter that instead.
                </p>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Logs Card */}
      <div className="section-panel" style={{ marginTop: '1rem' }}>
        <div className="panel-header">
          <h3 className="panel-title">
            <Bot size={18} />
            Alert logs (Recent 10 messages)
          </h3>
          <span className="badge-count">{(config.alertsLog || []).length}</span>
        </div>

        <div className="quick-list" style={{ gap: '0.5rem' }}>
          {(config.alertsLog && config.alertsLog.length > 0) ? (
            config.alertsLog.slice(0, 10).map((log, idx) => (
              <div 
                key={idx} 
                className="quick-card" 
                style={{ 
                  cursor: 'default', 
                  display: 'flex', 
                  flexDirection: 'row', 
                  justifyContent: 'space-between',
                  background: 'hsl(var(--bg-app))' 
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span className="quick-symbol">{log.symbol}</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{log.company}</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>
                    Filing date: {log.date} | Dispatched at: {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <a 
                    href={log.pdfUrl} 
                    target="_blank" 
                    rel="noreferrer" 
                    style={{ fontSize: '0.8rem', color: 'hsl(var(--primary))', textDecoration: 'none' }}
                  >
                    View Filing
                  </a>
                  
                  {log.status === 'Success' ? (
                    <span className="sync-badge" style={{ color: 'hsl(var(--success))', background: 'hsl(var(--success-muted))', border: '1px solid hsl(var(--success) / 0.2)', fontSize: '0.7rem' }}>
                      <CheckCircle size={10} /> Dispatched
                    </span>
                  ) : (
                    <span className="sync-badge" style={{ color: 'hsl(var(--danger))', background: 'hsl(var(--danger-muted))', border: '1px solid hsl(var(--danger) / 0.2)', fontSize: '0.7rem' }}>
                      <AlertCircle size={10} /> {log.status}
                    </span>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="empty-state" style={{ padding: '2rem' }}>
              <Bot size={32} />
              <p>No alerts have been dispatched yet. When a company announces a dividend on NSE, it will show up here.</p>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

export default TelegramAgent;
