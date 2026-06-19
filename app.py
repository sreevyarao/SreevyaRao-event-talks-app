from flask import Flask, jsonify, render_template, request
import requests
import xml.etree.ElementTree as ET
import re
import time
import html

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache to avoid rate-limiting from Google Cloud feed
feed_cache = {
    "data": None,
    "timestamp": 0
}
CACHE_DURATION = 60  # Cache duration in seconds (1 minute)

def fetch_feed_xml():
    """Fetches the XML feed. Uses cache if valid, unless cache is empty or errored."""
    now = time.time()
    # If cache is valid, return it
    if feed_cache["data"] and (now - feed_cache["timestamp"] < CACHE_DURATION):
        print("Returning cached feed data.")
        return feed_cache["data"]
        
    try:
        print(f"Fetching fresh feed from {FEED_URL}...")
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
        response = requests.get(FEED_URL, headers=headers, timeout=10)
        if response.status_code == 200:
            feed_cache["data"] = response.text
            feed_cache["timestamp"] = now
            return response.text
        else:
            print(f"Failed to fetch feed, status code: {response.status_code}")
            # If request fails, fallback to expired cache if available
            if feed_cache["data"]:
                print("Falling back to expired cache.")
                return feed_cache["data"]
            return None
    except Exception as e:
        print(f"Error fetching feed: {e}")
        if feed_cache["data"]:
            print("Falling back to expired cache due to exception.")
            return feed_cache["data"]
        return None

def parse_release_notes(xml_data):
    """Parses BigQuery release notes XML and returns list of individual updates."""
    if not xml_data:
        return []
        
    try:
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        entries = root.findall('atom:entry', ns)
        
        releases = []
        uid_counter = 0
        
        for entry in entries:
            date_str = entry.find('atom:title', ns).text if entry.find('atom:title', ns) is not None else "Unknown Date"
            updated = entry.find('atom:updated', ns).text if entry.find('atom:updated', ns) is not None else ""
            link_el = entry.find('atom:link', ns)
            link = link_el.attrib.get('href', '') if link_el is not None else ''
            
            content_el = entry.find('atom:content', ns)
            content_html = content_el.text if content_el is not None else ""
            
            # Split feed content html by <h3> headings (e.g., <h3>Feature</h3>, <h3>Change</h3>)
            # This allows splitting a single day's digest into individual items.
            parts = re.split(r'(<h3>.*?</h3>)', content_html, flags=re.DOTALL)
            
            current_type = "Update"
            sub_updates = []
            
            i = 0
            while i < len(parts):
                part = parts[i].strip()
                if not part:
                    i += 1
                    continue
                if part.startswith('<h3>') and part.endswith('</h3>'):
                    current_type = part[4:-5].strip()
                    i += 1
                    if i < len(parts):
                        content = parts[i].strip()
                        sub_updates.append({
                            'type': current_type,
                            'content': content
                        })
                else:
                    # Content block without a preceding <h3> tag
                    sub_updates.append({
                        'type': 'Update',
                        'content': part
                    })
                i += 1
                
            # If splitting did not find any elements, use the full HTML
            if not sub_updates and content_html.strip():
                sub_updates.append({
                    'type': 'Update',
                    'content': content_html.strip()
                })
                
            # Flatten into single release objects with unique IDs
            for sub in sub_updates:
                uid_counter += 1
                releases.append({
                    'id': f"release-{uid_counter}",
                    'date': date_str,
                    'updated': updated,
                    'link': link,
                    'type': sub['type'],
                    'content': sub['content']
                })
                
        return releases
    except Exception as e:
        print(f"Error parsing XML: {e}")
        return []

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def releases():
    # If the user specifically triggers a refresh query param, bypass cache (with a tiny cooldown to prevent abuse)
    force_refresh = request.args.get('refresh', '').lower() == 'true'
    if force_refresh:
        # Cooldown check: don't allow refreshing more than once every 5 seconds
        if time.time() - feed_cache["timestamp"] > 5:
            feed_cache["timestamp"] = 0  # Invalidate cache to force fetch
            
    xml_data = fetch_feed_xml()
    data = parse_release_notes(xml_data)
    
    if not data:
        return jsonify({'error': 'Failed to fetch or parse release notes feed. Please try again later.'}), 500
        
    return jsonify(data)

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
