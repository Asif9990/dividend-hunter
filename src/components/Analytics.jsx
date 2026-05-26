import React, { useMemo } from 'react';
import { BarChart, PieChart, TrendingUp, Briefcase } from 'lucide-react';

function Analytics({ meetings }) {
  // 1. Calculate meeting purpose distribution
  const purposeStats = useMemo(() => {
    let results = 0;
    let dividend = 0;
    let fundRaise = 0;
    let other = 0;

    meetings.forEach(m => {
      const desc = (m.bm_desc || '').toLowerCase();
      const purp = (m.bm_purpose || '').toLowerCase();
      if (desc.includes('dividend') || purp.includes('dividend')) {
        dividend++;
      } else if (desc.includes('results') || desc.includes('financials') || purp.includes('results') || purp.includes('financial')) {
        results++;
      } else if (desc.includes('raise') || desc.includes('raising') || purp.includes('fund')) {
        fundRaise++;
      } else {
        other++;
      }
    });

    const total = meetings.length || 1;
    return [
      { name: 'Financial Results', count: results, percentage: Math.round((results / total) * 100), color: 'hsl(var(--info))' },
      { name: 'Dividends', count: dividend, percentage: Math.round((dividend / total) * 100), color: 'hsl(var(--success))' },
      { name: 'Fund Raising', count: fundRaise, percentage: Math.round((fundRaise / total) * 100), color: 'hsl(var(--warning))' },
      { name: 'Other Corporate', count: other, percentage: Math.round((other / total) * 100), color: 'hsl(var(--text-muted))' }
    ];
  }, [meetings]);

  // SVG Donut calculations
  const donutData = useMemo(() => {
    let accumulatedPercent = 0;
    return purposeStats.map(item => {
      const startPercent = accumulatedPercent;
      accumulatedPercent += item.percentage;
      
      // Calculate stroke-dasharray parameters for SVG circle
      // Circumference of radius 40 circle is 2 * PI * 40 = 251.2
      const circumference = 251.2;
      const strokeDash = (item.percentage / 100) * circumference;
      const strokeOffset = circumference - ((startPercent / 100) * circumference);

      return {
        ...item,
        strokeDash: `${strokeDash} ${circumference - strokeDash}`,
        strokeOffset
      };
    });
  }, [purposeStats]);

  // 2. Calculate weekly timeline distribution (Next 8 Weeks)
  const weeklyStats = useMemo(() => {
    const today = new Date();
    const weeks = Array.from({ length: 8 }, (_, idx) => {
      const start = new Date(today);
      start.setDate(today.getDate() + idx * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return {
        label: `Wk ${idx + 1}`,
        start,
        end,
        count: 0
      };
    });

    meetings.forEach(m => {
      const meetDate = new Date(m.bm_date);
      weeks.forEach(w => {
        if (meetDate >= w.start && meetDate <= w.end) {
          w.count++;
        }
      });
    });

    const maxCount = Math.max(...weeks.map(w => w.count), 1);
    return weeks.map(w => ({
      ...w,
      percentHeight: Math.round((w.count / maxCount) * 100)
    }));
  }, [meetings]);

  // 3. Calculate top sectors/industries holding meetings
  const industryStats = useMemo(() => {
    const industryCounts = {};
    meetings.forEach(m => {
      const ind = m.sm_indusrty || 'Other';
      if (ind !== '-') {
        industryCounts[ind] = (industryCounts[ind] || 0) + 1;
      }
    });

    const sorted = Object.entries(industryCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const totalFiltered = sorted.reduce((sum, item) => sum + item.count, 0) || 1;
    const maxCount = Math.max(...sorted.map(item => item.count), 1);

    return sorted.map(item => ({
      ...item,
      percentage: Math.round((item.count / maxCount) * 100)
    }));
  }, [meetings]);

  return (
    <div className="dashboard" style={{ animation: 'fadeIn 0.4s ease-out' }}>
      <div className="analytics-grid">
        
        {/* Purpose Distribution - Pie/Donut Chart */}
        <div className="chart-card">
          <div className="panel-header">
            <h3 className="panel-title">
              <PieChart size={18} style={{ color: 'hsl(var(--primary))' }} />
              Meeting Purposes Distribution
            </h3>
          </div>
          <div className="chart-wrapper" style={{ flexDirection: 'row' }}>
            <svg width="140" height="140" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" className="donut-circle-bg" />
              {donutData.map((item, idx) => (
                <circle
                  key={idx}
                  cx="50"
                  cy="50"
                  r="40"
                  className="donut-circle-val"
                  stroke={item.color}
                  strokeDasharray={item.strokeDash}
                  strokeDashoffset={item.strokeOffset}
                />
              ))}
              <text x="50" y="52" textAnchor="middle" fill="hsl(var(--text-primary))" style={{ fontSize: '10px', fontWeight: 700 }}>
                {meetings.length}
              </text>
              <text x="50" y="62" textAnchor="middle" fill="hsl(var(--text-muted))" style={{ fontSize: '6px', fontWeight: 500, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Meetings
              </text>
            </svg>
            <div className="donut-legend">
              {donutData.map((item, idx) => (
                <div key={idx} className="legend-item">
                  <span className="legend-color" style={{ background: item.color }}></span>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontWeight: 600 }}>{item.name}</span>
                    <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>
                      {item.count} meetings ({item.percentage}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Weekly Volumetrics - Vertical Bar Chart */}
        <div className="chart-card">
          <div className="panel-header">
            <h3 className="panel-title">
              <TrendingUp size={18} style={{ color: 'hsl(var(--success))' }} />
              Scheduled Volume (Next 8 Weeks)
            </h3>
          </div>
          <div className="chart-wrapper">
            <div className="bar-chart-container">
              {weeklyStats.map((week, idx) => (
                <div key={idx} className="bar-col">
                  <div 
                    className="bar-rect" 
                    style={{ height: `${week.percentHeight}%` }}
                    title={`${week.count} meetings scheduled`}
                  >
                    <span className="bar-value">{week.count}</span>
                  </div>
                  <span className="bar-label">{week.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Top Sectors - Horizontal Bar Chart */}
        <div className="chart-card" style={{ gridColumn: 'span 1' }}>
          <div className="panel-header">
            <h3 className="panel-title">
              <Briefcase size={18} style={{ color: 'hsl(var(--info))' }} />
              Active Industries / Sectors
            </h3>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', minHeight: '200px', width: '100%' }}>
            {industryStats.length > 0 ? (
              <div className="horizontal-bars">
                {industryStats.map((item, idx) => (
                  <div key={idx} className="horizontal-bar-row">
                    <span className="h-bar-label" title={item.name}>{item.name}</span>
                    <div className="h-bar-track">
                      <div 
                        className="h-bar-fill" 
                        style={{ width: `${item.percentage}%`, transformOrigin: 'left' }}
                      />
                    </div>
                    <span className="h-bar-value">{item.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state" style={{ width: '100%', border: 'none' }}>
                <p>No industry data available.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

export default Analytics;
