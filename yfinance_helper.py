import os
import sys
import argparse
import json
import urllib.request
import urllib.parse
import re
import io
import pypdf
import yfinance as yf
from fpdf import FPDF

# Format numeric currency values to Crores/Millions for Indian markets
def format_indian_currency(val):
    if val is None or not isinstance(val, (int, float)):
        return 'N/A'
    
    # 1 Crore = 10,000,000 (10 Million)
    if val >= 10000000:
        crores = val / 10000000
        return f"Rs. {crores:,.2f} Cr"
    elif val >= 100000:
        lakhs = val / 100000
        return f"Rs. {lakhs:,.2f} Lakh"
    else:
        return f"Rs. {val:,.2f}"

def fetch_google_news(symbol):
    print(f"Fetching news for {symbol}...")
    url = f"https://news.google.com/rss/search?q={urllib.parse.quote(symbol)}+stock+India&hl=en-IN&gl=IN&ceid=IN:en"
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_text = response.read().decode('utf-8')
            
        items = []
        matches = re.finditer(r'<item>([\s\S]*?)</item>', xml_text)
        for match in matches:
            item_content = match.group(1)
            title_match = re.search(r'<title>([\s\S]*?)</title>', item_content)
            link_match = re.search(r'<link>([\s\S]*?)</link>', item_content)
            pub_date_match = re.search(r'<pubDate>([\s\S]*?)</pubDate>', item_content)
            
            title = title_match.group(1).replace('<![CDATA[', '').replace(']]>', '').strip() if title_match else ''
            # Remove publisher suffix from Google News title
            if ' - ' in title:
                title = title.split(' - ')[0]
                
            items.append({
                'title': title,
                'link': link_match.group(1).strip() if link_match else '',
                'pubDate': pub_date_match.group(1).strip() if pub_date_match else ''
            })
            if len(items) >= 5:
                break
        return items
    except Exception as e:
        print(f"Error fetching news: {str(e)}")
        return []

def parse_announcement_pdf(pdf_url):
    print(f"Parsing announcement PDF from {pdf_url}...")
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.nseindia.com/'
    }
    
    try:
        req = urllib.request.Request(pdf_url, headers=headers)
        with urllib.request.urlopen(req, timeout=15) as response:
            pdf_data = response.read()
            
        pdf_file = io.BytesIO(pdf_data)
        reader = pypdf.PdfReader(pdf_file)
        text = ""
        for page in reader.pages:
            text += page.extract_text() + "\n"
            
        # Clean text spacing
        text_clean = re.sub(r'\s+', ' ', text)
        
        # Regex matching for dividend per share
        # Match e.g. "Dividend of Rs. 5", "Rs. 2.50 per share", "dividend at 150%", "recommend dividend of 2.5/-"
        div_amount = "Not announced / check PDF"
        record_date = "Not announced / check PDF"
        
        # 1. Dividend Amount searches
        # Try matching decimal numbers after "Rs." or "Rupees" or before "per share"
        amt_match = re.search(r'(?i)(?:dividend|interim dividend)(?:\s+of|\s+at)?\s*(?:Rs\.?|INR)?\s*(\d+(?:\.\d+)?)', text_clean)
        if amt_match:
            div_amount = f"Rs. {amt_match.group(1)}"
        else:
            pct_match = re.search(r'(?i)(?:dividend|interim dividend)(?:\s+of|\s+at)?\s*(\d+)%', text_clean)
            if pct_match:
                div_amount = f"{pct_match.group(1)}% of Face Value"
                
        # 2. Record Date searches
        # Match e.g. "Record Date is Friday, June 12, 2026", "fixed June 15, 2026 as record date"
        rec_match = re.search(r'(?i)record\s+date\s+(?:is|fixed\s+as|on)?\s*([0-9a-zA-Z\s,-]{6,25})', text_clean)
        if rec_match:
            record_date = rec_match.group(1).strip()
        else:
            closure_match = re.search(r'(?i)book\s+closure\s+(?:is|from)?\s*([0-9a-zA-Z\s,-]{6,30})', text_clean)
            if closure_match:
                record_date = f"Book Closure: {closure_match.group(1).strip()}"
                
        return {
            'success': True,
            'amount': div_amount,
            'record_date': record_date,
            'snippet': text_clean[:500]
        }
    except Exception as e:
        print(f"Error parsing PDF: {str(e)}")
        return {
            'success': False,
            'amount': "Check PDF (Scanned/Error)",
            'record_date': "Check PDF (Scanned/Error)",
            'error': str(e)
        }

def get_stock_fundamentals(symbol):
    symbol_ns = f"{symbol}.NS"
    print(f"Fetching stock fundamentals for {symbol_ns}...")
    try:
        ticker = yf.Ticker(symbol_ns)
        info = ticker.info
        
        # Fallback to get latest dividend from yfinance if not parsed from PDF
        latest_dividend = 'N/A'
        latest_dividend_date = 'N/A'
        try:
            divs = ticker.dividends
            if not divs.empty:
                latest_dividend = f"Rs. {divs.iloc[-1]:.2f}"
                latest_dividend_date = divs.index[-1].strftime('%d-%b-%Y')
        except:
            pass
            
        fundamentals = {
            'name': info.get('longName', symbol),
            'sector': info.get('sector', 'N/A'),
            'industry': info.get('industry', 'N/A'),
            'marketCap': format_indian_currency(info.get('marketCap')),
            'trailingPE': f"{info.get('trailingPE', 0.0):.2f}" if info.get('trailingPE') else 'N/A',
            'totalCash': format_indian_currency(info.get('totalCash')),
            'totalDebt': format_indian_currency(info.get('totalDebt')),
            'debtToEquity': f"{info.get('debtToEquity', 0.0):.2f}%" if info.get('debtToEquity') else 'N/A',
            'operatingCashflow': format_indian_currency(info.get('operatingCashflow')),
            'freeCashflow': format_indian_currency(info.get('freeCashflow')),
            'currentPrice': f"Rs. {info.get('currentPrice', 0.0):,.2f}" if info.get('currentPrice') else 'N/A',
            'yf_dividend': latest_dividend,
            'yf_dividend_date': latest_dividend_date
        }
        return fundamentals
    except Exception as e:
        print(f"Error fetching fundamentals: {str(e)}")
        return None

def generate_pdf_report(filename, symbol, data, news, pdf_url, pdf_div_info):
    print(f"Generating PDF report: {filename}...")
    
    # Initialize FPDF
    pdf = FPDF()
    pdf.add_page()
    
    # Colors
    primary_color = (76, 29, 149) # Violet
    text_color = (31, 41, 55) # Dark Grey
    
    # Report Title Header
    pdf.set_font('Helvetica', 'B', 18)
    pdf.set_text_color(*primary_color)
    pdf.cell(0, 10, "Corporate Announcement & Research Report")
    pdf.ln(12)
    
    # Divider line
    pdf.set_draw_color(*primary_color)
    pdf.set_line_width(0.8)
    pdf.line(10, pdf.get_y(), 200, pdf.get_y())
    pdf.ln(5)
    
    # Company Profile Header
    pdf.set_text_color(*text_color)
    pdf.set_font('Helvetica', 'B', 14)
    company_name = data.get('name', symbol) if data else symbol
    pdf.cell(0, 8, f"{company_name} ({symbol})")
    pdf.ln(8)
    
    # 1. Dividend Announcement Info
    pdf.set_font('Helvetica', 'B', 11)
    pdf.set_text_color(*primary_color)
    pdf.cell(0, 6, "1. DIVIDEND ANNOUNCEMENT DETAILS")
    pdf.ln(6)
    
    pdf.set_font('Helvetica', '', 10)
    pdf.set_text_color(0, 0, 0)
    
    pdf.cell(50, 6, "Dividend / Share:")
    pdf.cell(0, 6, pdf_div_info.get('amount', 'N/A'), ln=True)
    
    pdf.cell(50, 6, "Record Date:")
    pdf.cell(0, 6, pdf_div_info.get('record_date', 'N/A'), ln=True)
    
    if data and data.get('yf_dividend') != 'N/A':
        pdf.cell(50, 6, "YFinance Last Dividend:")
        pdf.cell(0, 6, f"{data['yf_dividend']} (Ex-Date: {data['yf_dividend_date']})", ln=True)
        
    pdf.cell(50, 6, "Official Exchange Filing PDF:")
    pdf.set_text_color(29, 78, 216) # Blue for links
    pdf.cell(0, 6, "Open Official NSE PDF", link=pdf_url, ln=True)
    pdf.set_text_color(0, 0, 0)
    pdf.ln(6)
    
    # 2. Company Fundamentals Table
    pdf.set_font('Helvetica', 'B', 11)
    pdf.set_text_color(*primary_color)
    pdf.cell(0, 6, "2. COMPANY FINANCIAL FUNDAMENTALS")
    pdf.ln(6)
    
    pdf.set_font('Helvetica', '', 10)
    pdf.set_text_color(0, 0, 0)
    
    if data:
        # Table Header
        pdf.set_fill_color(243, 244, 246)
        pdf.set_font('Helvetica', 'B', 9)
        pdf.cell(60, 6, "Metric", border=1, fill=True)
        pdf.cell(100, 6, "Value / Status", border=1, fill=True, ln=True)
        
        pdf.set_font('Helvetica', '', 9)
        metrics = [
            ("Current Share Price", data.get('currentPrice')),
            ("Market Capitalization", data.get('marketCap')),
            ("P/E Ratio", data.get('trailingPE')),
            ("Cash in Hand / Cash Balance", data.get('totalCash')),
            ("Total Outstanding Debt", data.get('totalDebt')),
            ("Debt to Equity Ratio", data.get('debtToEquity')),
            ("Operating Cash Flow", data.get('operatingCashflow')),
            ("Free Cash Flow", data.get('freeCashflow')),
            ("Sector / Industry", f"{data.get('sector')} / {data.get('industry')}")
        ]
        
        for k, v in metrics:
            pdf.cell(60, 6, k, border=1)
            # Add highlighting warning if debt is high or PE is N/A
            if k == "Total Outstanding Debt" and v != 'N/A' and 'Cr' in str(v):
                pdf.set_text_color(185, 28, 28) # Red for debt
            else:
                pdf.set_text_color(0, 0, 0)
            pdf.cell(100, 6, str(v), border=1, ln=True)
            
        pdf.set_text_color(0, 0, 0)
    else:
        pdf.cell(0, 6, "Fundamentals data not available. (Check internet connectivity or symbol).", ln=True)
    pdf.ln(6)
    
    # 3. Latest News
    pdf.set_font('Helvetica', 'B', 11)
    pdf.set_text_color(*primary_color)
    pdf.cell(0, 6, "3. LATEST NEWS & DEVELOPMENTS")
    pdf.ln(6)
    
    pdf.set_text_color(0, 0, 0)
    if news and len(news) > 0:
        for idx, item in enumerate(news):
            pdf.set_font('Helvetica', 'B', 9)
            pdf.cell(0, 5, f"{idx+1}. {item['title']}", ln=True)
            pdf.set_font('Helvetica', 'I', 8)
            pdf.set_text_color(107, 114, 128)
            pdf.cell(0, 4, f"Published Date: {item['pubDate']}", ln=True)
            pdf.set_text_color(29, 78, 216)
            pdf.cell(0, 4, f"Link: {item['link']}", link=item['link'], ln=True)
            pdf.set_text_color(0, 0, 0)
            pdf.ln(2)
    else:
        pdf.set_font('Helvetica', '', 9)
        pdf.cell(0, 6, "No recent news stories found for this stock.", ln=True)
        
    # Save output file
    pdf.output(filename)
    print("Report generated successfully.")

def send_telegram_alert(token, chat_id, message_html, document_path=None):
    print("Sending alert to Telegram...")
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    
    # URL encode parameters
    params = {
        'chat_id': chat_id,
        'text': message_html,
        'parse_mode': 'HTML',
        'disable_web_page_preview': 'false'
    }
    
    try:
        data = urllib.parse.urlencode(params).encode('utf-8')
        req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/x-www-form-urlencoded'})
        with urllib.request.urlopen(req, timeout=15) as res:
            res_data = res.read().decode('utf-8')
            print("Telegram text message sent successfully.")
            
        if document_path and os.path.exists(document_path):
            print(f"Sending document {document_path} to Telegram...")
            doc_url = f"https://api.telegram.org/bot{token}/sendDocument"
            
            # Simple multipart/form-data assembly for file sending
            boundary = '----TelegramBotBoundary123456789'
            parts = []
            
            # Add chat_id field
            parts.append(f'--{boundary}')
            parts.append('Content-Disposition: form-data; name="chat_id"')
            parts.append('')
            parts.append(str(chat_id))
            
            # Add document file field
            filename = os.path.basename(document_path)
            parts.append(f'--{boundary}')
            parts.append(f'Content-Disposition: form-data; name="document"; filename="{filename}"')
            parts.append('Content-Type: application/pdf')
            parts.append('')
            
            # Read file in binary
            with open(document_path, 'rb') as f:
                file_content = f.read()
                
            body = b'\r\n'.join([p.encode('utf-8') if isinstance(p, str) else p for p in parts])
            body += b'\r\n' + file_content + b'\r\n' + f'--{boundary}--'.encode('utf-8') + b'\r\n'
            
            headers = {
                'Content-Type': f'multipart/form-data; boundary={boundary}',
                'Content-Length': str(len(body))
            }
            
            req_doc = urllib.request.Request(doc_url, data=body, headers=headers)
            with urllib.request.urlopen(req_doc, timeout=20) as res_doc:
                res_doc_data = res_doc.read().decode('utf-8')
                print("Telegram document report sent successfully.")
                
        return True
    except Exception as e:
        print(f"Failed to send Telegram alert: {str(e)}")
        return False

def main():
    parser = argparse.ArgumentParser(description='Yahoo Finance & PDF Parsing Stock Assistant')
    parser.add_argument('--symbol', required=True, help='Stock symbol without .NS suffix (e.g. RELIANCE)')
    parser.add_argument('--pdf_url', required=True, help='Filing PDF URL to read')
    parser.add_argument('--token', required=True, help='Telegram Bot Token')
    parser.add_argument('--chat_id', required=True, help='Telegram Chat ID')
    parser.add_argument('--output_dir', default='data', help='Directory to save reports')
    
    args = parser.parse_args()
    
    symbol = args.symbol.upper()
    pdf_url = args.pdf_url
    token = args.token
    chat_id = args.chat_id
    output_dir = args.output_dir
    
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        
    print(f"\n================ STARTING AGENT FOR {symbol} ================")
    
    # 1. Parse corporate action PDF
    pdf_info = parse_announcement_pdf(pdf_url)
    
    # 2. Get Stock Fundamentals
    fundamentals = get_stock_fundamentals(symbol)
    
    # 3. Get Stock News
    news = fetch_google_news(symbol)
    
    # 4. Generate local PDF Report
    pdf_filename = os.path.join(output_dir, f"{symbol}_ResearchReport.pdf")
    generate_pdf_report(pdf_filename, symbol, fundamentals, news, pdf_url, pdf_info)
    
    # 5. Format Telegram HTML Message
    comp_name = fundamentals.get('name', symbol) if fundamentals else symbol
    price = fundamentals.get('currentPrice', 'N/A') if fundamentals else 'N/A'
    mcap = fundamentals.get('marketCap', 'N/A') if fundamentals else 'N/A'
    pe = fundamentals.get('trailingPE', 'N/A') if fundamentals else 'N/A'
    debt = fundamentals.get('totalDebt', 'N/A') if fundamentals else 'N/A'
    cash = fundamentals.get('totalCash', 'N/A') if fundamentals else 'N/A'
    fc = fundamentals.get('freeCashflow', 'N/A') if fundamentals else 'N/A'
    sector = fundamentals.get('sector', 'N/A') if fundamentals else 'N/A'
    
    # Build text alert
    tg_message = f"🔔 <b>DIVIDEND ANNOUNCEMENT ALERT</b>\n\n"
    tg_message += f"🏢 <b>Company:</b> {comp_name} (<b>{symbol}</b>)\n"
    tg_message += f"📊 <b>Sector:</b> {sector}\n"
    tg_message += f"💰 <b>Current Price:</b> {price}\n\n"
    
    tg_message += f"🎯 <b>DIVIDEND INTIMATION:</b>\n"
    tg_message += f"• <b>Dividend/Share:</b> {pdf_info.get('amount')}\n"
    tg_message += f"• <b>Record Date:</b> {pdf_info.get('record_date')}\n"
    tg_message += f"• <b>Filing Link:</b> <a href='{pdf_url}'>Official NSE PDF</a>\n\n"
    
    tg_message += f"📈 <b>KEY FUNDAMENTALS:</b>\n"
    tg_message += f"• <b>Market Cap:</b> {mcap}\n"
    tg_message += f"• <b>P/E Ratio:</b> {pe}\n"
    tg_message += f"• <b>Cash in Hand:</b> {cash}\n"
    tg_message += f"• <b>Total Debt:</b> {debt}\n"
    tg_message += f"• <b>Free Cash Flow:</b> {fc}\n\n"
    
    if news and len(news) > 0:
        tg_message += f"📰 <b>LATEST NEWS HEADLINES:</b>\n"
        for idx, item in enumerate(news[:3]):
            tg_message += f"{idx+1}. <a href='{item['link']}'>{item['title']}</a>\n"
        tg_message += "\n"
        
    tg_message += f"<i>📄 A detailed PDF research report has been compiled and is attached below.</i>"
    
    # 6. Dispatch to Telegram
    success = send_telegram_alert(token, chat_id, tg_message, pdf_filename)
    
    if success:
        print(f"Agent successfully processed {symbol} and sent alerts!")
    else:
        print(f"Agent failed to send alerts for {symbol}.")
        
    print("============================================================\n")

if __name__ == '__main__':
    main()
