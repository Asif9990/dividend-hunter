import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import https from 'https';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Paths to local JSON databases
const DATA_DIR = path.join(__dirname, 'data');
const MEETINGS_FILE = path.join(DATA_DIR, 'meetings.json');
const WATCHLIST_FILE = path.join(DATA_DIR, 'watchlist.json');
const NOTES_FILE = path.join(DATA_DIR, 'notes.json');

// Ensure data directory and files exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const initJsonFile = (filePath, defaultData) => {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2));
  }
};

initJsonFile(MEETINGS_FILE, []);
initJsonFile(WATCHLIST_FILE, []);
initJsonFile(NOTES_FILE, {});

// Helper function to read/write JSON files
const readJson = (filePath) => {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    console.error(`Error reading file ${filePath}:`, error);
    return [];
  }
};

const writeJson = (filePath, data) => {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error(`Error writing file ${filePath}:`, error);
  }
};

// Date utility functions
function getFormattedDate(date) {
  const d = new Date(date);
  let day = '' + d.getDate();
  let month = '' + (d.getMonth() + 1);
  const year = d.getFullYear();

  if (day.length < 2) day = '0' + day;
  if (month.length < 2) month = '0' + month;

  return [day, month, year].join('-');
}

// Scrape board meetings from NSE
function fetchNseCookies() {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Referer': 'https://www.nseindia.com/',
  };

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'www.nseindia.com',
      port: 443,
      path: '/',
      method: 'GET',
      headers: headers
    };

    const req = https.request(options, (res) => {
      const cookies = res.headers['set-cookie'] || [];
      const cookieStr = cookies.map(c => c.split(';')[0]).join('; ');
      resolve(cookieStr);
    });

    req.on('error', (e) => reject(e));
    req.end();
  });
}

function fetchNseBoardMeetings(cookieStr, fromDate, toDate) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Referer': 'https://www.nseindia.com/companies-listing/corporate-filings-board-meetings',
    'Cookie': cookieStr,
  };

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'www.nseindia.com',
      port: 443,
      path: `/api/corporate-board-meetings?index=equities&from_date=${fromDate}&to_date=${toDate}`,
      method: 'GET',
      headers: headers
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error('Failed to parse JSON response from NSE.'));
          }
        } else {
          reject(new Error(`NSE API returned status code ${res.statusCode}`));
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.end();
  });
}

// REST Endpoints

// 1. Get Board Meetings (with filters)
app.get('/api/meetings', (req, res) => {
  const meetings = readJson(MEETINGS_FILE);
  const { search, purpose, from_date, to_date, watchedOnly, hasNotesOnly } = req.query;
  const watchlist = readJson(WATCHLIST_FILE);
  const notes = readJson(NOTES_FILE);

  let filtered = [...meetings];

  // Filter: Search (Symbol or Company Name)
  if (search) {
    const term = search.toLowerCase();
    filtered = filtered.filter(m => 
      (m.bm_symbol && m.bm_symbol.toLowerCase().includes(term)) ||
      (m.sm_name && m.sm_name.toLowerCase().includes(term))
    );
  }

  // Filter: Purpose category
  if (purpose && purpose !== 'All') {
    const pTerm = purpose.toLowerCase();
    filtered = filtered.filter(m => {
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
  if (from_date) {
    const fromTime = new Date(from_date).getTime();
    filtered = filtered.filter(m => {
      const meetingDate = new Date(m.bm_date);
      return meetingDate.getTime() >= fromTime;
    });
  }

  if (to_date) {
    const toTime = new Date(to_date).getTime();
    filtered = filtered.filter(m => {
      const meetingDate = new Date(m.bm_date);
      return meetingDate.getTime() <= toTime;
    });
  }

  // Filter: Watched only
  if (watchedOnly === 'true') {
    filtered = filtered.filter(m => watchlist.includes(m.bm_symbol));
  }

  // Filter: Has notes only
  if (hasNotesOnly === 'true') {
    filtered = filtered.filter(m => {
      const id = `${m.bm_symbol}_${m.bm_date}`;
      return notes[id] && (notes[id].note || notes[id].reminder);
    });
  }

  // Sort: By date descending/ascending. We will default to upcoming first, then past
  filtered.sort((a, b) => new Date(a.bm_date).getTime() - new Date(b.bm_date).getTime());

  res.json(filtered);
});

// 2. Sync with NSE
app.post('/api/sync', async (req, res) => {
  try {
    const cookies = await fetchNseCookies();
    
    // Default to a 6-month window (3 months back, 3 months forward)
    const today = new Date();
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(today.getMonth() - 3);
    const threeMonthsFromNow = new Date();
    threeMonthsFromNow.setMonth(today.getMonth() + 3);

    const fromDateStr = getFormattedDate(threeMonthsAgo);
    const toDateStr = getFormattedDate(threeMonthsFromNow);

    console.log(`Syncing NSE data from ${fromDateStr} to ${toDateStr}...`);
    const nseData = await fetchNseBoardMeetings(cookies, fromDateStr, toDateStr);
    
    if (nseData && Array.isArray(nseData)) {
      // Read current meetings
      const currentMeetings = readJson(MEETINGS_FILE);
      
      // Merge logic: avoid duplicate filings. Unique identifier can be symbol + date + description/purpose
      const uniqueMeetingsMap = new Map();
      
      // Populate map with existing meetings
      currentMeetings.forEach(m => {
        const id = `${m.bm_symbol}_${m.bm_date}_${(m.bm_purpose || '').substring(0, 30)}`;
        uniqueMeetingsMap.set(id, m);
      });

      // Merge new meetings from NSE
      let newCount = 0;
      nseData.forEach(m => {
        const id = `${m.bm_symbol}_${m.bm_date}_${(m.bm_purpose || '').substring(0, 30)}`;
        if (!uniqueMeetingsMap.has(id)) {
          uniqueMeetingsMap.set(id, m);
          newCount++;
        } else {
          // Update the details if any changed
          uniqueMeetingsMap.set(id, { ...uniqueMeetingsMap.get(id), ...m });
        }
      });

      const mergedList = Array.from(uniqueMeetingsMap.values());
      // Sort by date ascending
      mergedList.sort((a, b) => new Date(a.bm_date).getTime() - new Date(b.bm_date).getTime());
      
      writeJson(MEETINGS_FILE, mergedList);
      
      res.json({
        success: true,
        message: `Sync completed successfully. Processed ${nseData.length} records, added ${newCount} new meetings. Total records: ${mergedList.length}.`,
        newAdded: newCount,
        total: mergedList.length
      });
    } else {
      res.status(500).json({ success: false, message: 'Invalid response data received from NSE.' });
    }
  } catch (error) {
    console.error('Error syncing with NSE:', error);
    res.status(500).json({ 
      success: false, 
      message: `Sync failed: ${error.message}. Please try again later or use offline cache.` 
    });
  }
});

// 3. Watchlist endpoints
app.get('/api/watchlist', (req, res) => {
  const watchlist = readJson(WATCHLIST_FILE);
  res.json(watchlist);
});

app.post('/api/watchlist', (req, res) => {
  const { symbol } = req.body;
  if (!symbol) return res.status(400).json({ error: 'Symbol is required' });

  const watchlist = readJson(WATCHLIST_FILE);
  const index = watchlist.indexOf(symbol);
  
  let isWatched = false;
  if (index > -1) {
    watchlist.splice(index, 1);
  } else {
    watchlist.push(symbol);
    isWatched = true;
  }
  
  writeJson(WATCHLIST_FILE, watchlist);
  res.json({ success: true, symbol, isWatched, watchlist });
});

// 4. Notes and Reminders endpoints
app.get('/api/notes', (req, res) => {
  const notes = readJson(NOTES_FILE);
  res.json(notes);
});

app.post('/api/notes', (req, res) => {
  const { meetingId, note, reminder } = req.body; // meetingId is `${symbol}_${date}`
  if (!meetingId) return res.status(400).json({ error: 'meetingId is required' });

  const notes = readJson(NOTES_FILE);
  
  notes[meetingId] = {
    note: note || '',
    reminder: !!reminder,
    updatedAt: new Date().toISOString()
  };

  // If both note is empty and reminder is false, clean up key
  if (!note && !reminder) {
    delete notes[meetingId];
  }

  writeJson(NOTES_FILE, notes);
  res.json({ success: true, meetingId, data: notes[meetingId] });
});

// 5. Telegram Agent Config and Logging endpoints
const TELEGRAM_FILE = path.join(DATA_DIR, 'telegram.json');
initJsonFile(TELEGRAM_FILE, {
  enabled: false,
  botToken: '',
  chatId: '',
  onlyDividends: true,
  lastProcessedPubDate: '',
  alertsLog: []
});

// Helper to find symbol from company name in meetings database
function findSymbolInDb(companyName) {
  try {
    const meetings = readJson(MEETINGS_FILE);
    const cleanName = companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const match = meetings.find(m => {
      if (!m.sm_name) return false;
      const mClean = m.sm_name.toLowerCase().replace(/[^a-z0-9]/g, '');
      return mClean.includes(cleanName) || cleanName.includes(mClean);
    });
    return match ? match.bm_symbol : null;
  } catch (e) {
    return null;
  }
}

function getSymbolFromLink(link, companyName) {
  if (!link) return findSymbolInDb(companyName);
  
  const parts = link.split('/');
  const filename = parts[parts.length - 1];
  let cleanName = filename;
  if (cleanName.toUpperCase().startsWith('PIBM_')) {
    cleanName = cleanName.substring(5);
  }
  const match = cleanName.match(/^([A-Z0-9]+)_/i);
  if (match) {
    return match[1].toUpperCase();
  }
  
  return findSymbolInDb(companyName) || null;
}

// Scrape board meetings RSS XML
function fetchRssXml() {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/xml, text/xml, */*',
    'Referer': 'https://www.nseindia.com/',
  };

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'www.nseindia.com',
      port: 443,
      path: '/content/RSS/Board_Meetings.xml',
      method: 'GET',
      headers: headers
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(data);
        } else {
          reject(new Error(`RSS feed returned status code ${res.statusCode}`));
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.end();
  });
}

function parseRssXml(xmlText) {
  const items = [];
  const matches = xmlText.matchAll(/<item>([\s\S]*?)<\/item>/g);
  for (const match of matches) {
    const itemContent = match[1];
    const titleMatch = itemContent.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = itemContent.match(/<link>([\s\S]*?)<\/link>/);
    const descMatch = itemContent.match(/<description>([\s\S]*?)<\/description>/);
    const pubDateMatch = itemContent.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    
    items.push({
      title: titleMatch ? titleMatch[1].trim() : '',
      link: linkMatch ? linkMatch[1].trim() : '',
      description: descMatch ? descMatch[1].trim() : '',
      pubDate: pubDateMatch ? pubDateMatch[1].trim() : ''
    });
  }
  return items;
}

// Background poller execution function
async function checkRssAndAlert() {
  const tgConfig = readJson(TELEGRAM_FILE);
  if (!tgConfig.enabled || !tgConfig.botToken || !tgConfig.chatId) {
    return;
  }

  console.log('Background Agent: Checking NSE Board Meetings RSS feed...');
  try {
    const xml = await fetchRssXml();
    const items = parseRssXml(xml);
    console.log(`Background Agent: Parsed ${items.length} items from RSS feed.`);

    if (items.length === 0) return;

    // Filter items newer than lastProcessedPubDate
    const lastDate = tgConfig.lastProcessedPubDate ? new Date(tgConfig.lastProcessedPubDate) : new Date(0);
    
    // Sort items so we process oldest to newest
    const newItems = items
      .filter(item => new Date(item.pubDate) > lastDate)
      .sort((a, b) => new Date(a.pubDate).getTime() - new Date(b.pubDate).getTime());

    if (newItems.length === 0) {
      console.log('Background Agent: No new board meeting announcements.');
      return;
    }

    console.log(`Background Agent: Found ${newItems.length} new board meeting announcements.`);

    let latestPubDate = tgConfig.lastProcessedPubDate;

    for (const item of newItems) {
      const isDividend = item.description.toLowerCase().includes('dividend') || item.title.toLowerCase().includes('dividend');
      
      // If onlyDividends config is active, skip non-dividend filings
      if (tgConfig.onlyDividends && !isDividend) {
        continue;
      }

      // Extract symbol from the filing
      const symbol = getSymbolFromLink(item.link, item.title);
      if (!symbol) {
        console.warn(`Background Agent: Could not resolve stock symbol for company ${item.title}`);
        continue;
      }

      console.log(`Background Agent: Triggering Telegram Alert for ${symbol}...`);
      
      // Execute yfinance_helper.py
      const cmd = `python yfinance_helper.py --symbol "${symbol}" --pdf_url "${item.link}" --token "${tgConfig.botToken}" --chat_id "${tgConfig.chatId}"`;
      
      // Spawn python child process
      exec(cmd, (error, stdout, stderr) => {
        const logEntry = {
          symbol,
          company: item.title,
          date: item.pubDate,
          pdfUrl: item.link,
          timestamp: new Date().toISOString(),
          status: 'Success'
        };

        if (error) {
          console.error(`Background Agent Error for ${symbol}:`, error.message);
          logEntry.status = `Failed: ${error.message}`;
        } else {
          console.log(`Background Agent Alerted successfully for ${symbol}!`);
        }

        // Save to logs
        const currentConfig = readJson(TELEGRAM_FILE);
        currentConfig.alertsLog = [logEntry, ...(currentConfig.alertsLog || [])].slice(0, 50); // limit to 50 logs
        writeJson(TELEGRAM_FILE, currentConfig);
      });

      // Update date tracker
      if (!latestPubDate || new Date(item.pubDate) > new Date(latestPubDate)) {
        latestPubDate = item.pubDate;
      }
    }

    // Save configuration states
    const finalConfig = readJson(TELEGRAM_FILE);
    finalConfig.lastProcessedPubDate = latestPubDate;
    writeJson(TELEGRAM_FILE, finalConfig);

  } catch (error) {
    console.error('Background Agent: RSS Polling loop error:', error.message);
  }
}

let pollerInterval = null;

// Start interval checks (runs every 5 minutes)
function startTelegramAgentPoller() {
  if (pollerInterval) {
    clearInterval(pollerInterval);
  }
  
  const tgConfig = readJson(TELEGRAM_FILE);
  if (tgConfig.enabled) {
    console.log('Background Agent: Telegram poller scheduler is starting...');
    pollerInterval = setInterval(checkRssAndAlert, 5 * 60 * 1000);
    // Trigger initial check on load after 3 seconds
    setTimeout(checkRssAndAlert, 3000);
  } else {
    console.log('Background Agent: Telegram poller scheduler is disabled.');
  }
}

app.get('/api/telegram', (req, res) => {
  const config = readJson(TELEGRAM_FILE);
  res.json(config);
});

app.post('/api/telegram', (req, res) => {
  const { enabled, botToken, chatId, onlyDividends } = req.body;
  const config = readJson(TELEGRAM_FILE);
  
  config.enabled = !!enabled;
  config.botToken = botToken || '';
  config.chatId = chatId || '';
  config.onlyDividends = onlyDividends !== false;
  
  writeJson(TELEGRAM_FILE, config);
  
  // Restart the poller with new settings
  startTelegramAgentPoller();
  
  res.json({ success: true, config });
});

app.post('/api/telegram/test', (req, res) => {
  const { botToken, chatId } = req.body;
  if (!botToken || !chatId) {
    return res.status(400).json({ error: 'Token and Chat ID are required' });
  }

  // Trigger yfinance_helper.py for test alert on TCS
  const symbol = 'TCS';
  const mockPdfUrl = 'https://nsearchives.nseindia.com/corporate/xbrl/PIBM_532540_2652026130346505.xml';
  console.log(`Manual Test: Triggering Telegram Alert for ${symbol}...`);
  
  const cmd = `python yfinance_helper.py --symbol "${symbol}" --pdf_url "${mockPdfUrl}" --token "${botToken}" --chat_id "${chatId}"`;
  
  exec(cmd, (error, stdout, stderr) => {
    if (error) {
      console.error(`Manual Test Error:`, error.message);
      return res.status(500).json({ success: false, error: error.message });
    }
    console.log(`Manual Test success!`);
    res.json({ success: true, stdout });
  });
});

app.post('/api/telegram/trigger', async (req, res) => {
  try {
    await checkRssAndAlert();
    res.json({ success: true, message: 'RSS feed check executed manually.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Serve frontend in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  // Start the Telegram RSS alert background poller
  startTelegramAgentPoller();
});
