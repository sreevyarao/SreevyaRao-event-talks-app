# BigQuery Release Hub 🚀

BigQuery Release Hub is a modern, responsive web dashboard built with **Python Flask** and **vanilla HTML, CSS, and JavaScript** that aggregates, filters, and shares Google BigQuery release notes in real-time.

---

## 🌟 Key Features

- **Automated RSS Feed Ingestion**: Fetches release notes from the official Google Cloud BigQuery RSS feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`).
- **Granular Update Parsing**: Splits multi-topic daily release entries into separate cards (Features, Changes, Issues, Deprecations, Announcements) so you can track and share specific updates.
- **Rich Dark Theme & Micro-Animations**: Built with a sleek glassmorphic theme (slate, cyan, and violet colors), card hover glows, status pulses, and spinning loading states.
- **Dynamic Search & Filtering**:
  - **Debounced Search**: Matches keywords dynamically inside the release content.
  - **Text Highlighting**: Matches are automatically highlighted (`<mark>`) inside the rendered content blocks.
  - **Type Badges**: Instantly filter updates by type (Features, Changes, Issues, Announcements, Deprecations).
- **Interactive X (Twitter) Composer**:
  - Click **"Tweet Update"** on any card to open a custom composer.
  - Select multiple cards to open a combined digest template.
  - Features a **280-character validation counter** and progress ring.
  - Built-in **Auto-Formatter** that automatically shapes text with clean structures and relevant emojis.
- **Local Cache**: Uses an in-memory server cache to minimize requests and prevent rate-limiting from Google Cloud.

---

## 📂 Project Structure

- `app.py`: Python Flask backend with XML feed parsing, caching, and REST endpoints.
- `requirements.txt`: Python package dependencies (`Flask`, `requests`).
- `templates/index.html`: Dashboard structure, loaders, filtering controls, and modals.
- `static/css/style.css`: Clean, customized dark mode CSS with CSS variables, animations, and transitions.
- `static/js/app.js`: State management, search-filter operations, card selection drawers, and Twitter composer logic.
- `.gitignore`: Configured to ignore cache files, virtual environments, and system logs.

---

## 🚀 How to Run Locally

### 1. Install Dependencies
Install the required packages using `pip`:
```bash
pip install -r requirements.txt
```

### 2. Start the Server
Run the Flask application:
```bash
python app.py
```

### 3. Open in Browser
Open your browser and navigate to:
```
http://127.0.0.1:5000
```

---

## 💻 Tech Stack
- **Backend**: Python, Flask, Requests
- **Frontend**: HTML5, Vanilla CSS3 (Custom Variables, Flexbox, Grid), Vanilla JavaScript (ES6)
- **Icons**: FontAwesome v6
- **Fonts**: Google Fonts (Outfit & Plus Jakarta Sans)
