# PageRelay

A powerful yet easy-to-use Chrome/Edge browser extension that automatically collects page data and relays it to your backend, with support for per-URL configurations, custom CSS selectors, and dynamic HTML injection.

## Features

### Core Functionality
- **Per-URL Configurations**: Create multiple configurations, each matching specific URL patterns
- **Standard Field Collection**: Automatically capture URL, title, meta description, selected text, HTML snapshot, and timestamp
- **Custom CSS Selectors**: Extract any data from the page using CSS selectors (no coding required!)
- **Visual Picker Tool**: Point-and-click to select elements on the page
- **Configurable Backend**: POST data to any backend URL
- **Dynamic HTML Injection**: Backend can inject HTML at the top of any page

### User Experience
- **Live URL Pattern Validation**: See examples of matching URLs as you type
- **CSS Selector Validation**: Invalid selectors are caught before saving
- **Storage Quota Monitoring**: Visual indicator shows extension storage usage
- **Duplicate Field Detection**: Prevents accidental field name conflicts
- **Tab-Based UI**: Clean interface for general settings and URL configurations

### Technical
- **Manifest V3**: Modern, secure browser extension architecture
- **Shared Utilities**: Centralized, well-documented code
- **JSDoc Documentation**: Full inline documentation for developers
- **Input Validation**: Comprehensive validation prevents errors

## Installation

### 1. Generate Icons

Open `create-icons.html` in your browser and download the three generated icon files (`icon16.png`, `icon48.png`, `icon128.png`). Place them in the extension directory.

### 2. Load Extension in Chrome/Edge

1. Open Chrome/Edge and navigate to `chrome://extensions/` (or `edge://extensions/`)
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the extension directory (`C:\projects\percix\browser_extantions\page_relay\claude`)

## Configuration

### Quick Start

1. Click the PageRelay extension icon in your browser toolbar
2. In the **General** tab, enter your backend URL (e.g., `https://your-backend.com/api/page-data`)
3. Click "Save"

### URL-Specific Configurations

Create custom configurations for different websites:

1. Click the extension icon and switch to the **URL Configurations** tab
2. Click **"Add URL Configuration"**
3. Fill in the configuration:
   - **Name**: A descriptive name (e.g., "GitHub Issues")
   - **URL Pattern**: A pattern to match URLs (e.g., `https://github.com/*/issues/*`)
     - Use `*` as a wildcard for any string
     - Use `?` as a wildcard for a single character
     - The extension shows you example matches in real-time!
   - **Standard Fields**: Check which standard fields to collect
   - **Custom Fields**: Add CSS selectors to extract specific data

### Using the Visual Picker

Don't know CSS selectors? No problem!

1. Click **"Pick Fields from Page"** in the configuration modal
2. Click on elements in the page to select them
3. The extension generates CSS selectors automatically
4. Click **"Done"** to add the selected fields to your configuration

### Example Configuration

**For a health meeting scheduler:**
- Name: `Health Meetings`
- URL Pattern: `https://health.example.com/meetings/*`
- Standard Fields: URL, Title, Timestamp
- Custom Fields:
  - `meetingTime` → `.meeting-time` (textContent)
  - `doctorName` → `.doctor-name` (textContent)
  - `appointmentLink` → `.appointment-link` (href)

## How It Works

### Page Data Collection

When a page matches a URL configuration, the content script collects:

**Standard Fields (optional, configurable per URL):**
```json
{
  "url": "https://example.com",
  "title": "Page Title",
  "metaDescription": "Page description from meta tag",
  "selectedText": "Currently selected text if any",
  "htmlSnapshot": "<!DOCTYPE html>...",
  "timestamp": "2025-11-02T12:00:00.000Z"
}
```

**Custom Fields (defined by CSS selectors):**
```json
{
  "meetingTime": "2:00 PM",
  "doctorName": "Dr. Smith",
  "appointmentLink": "https://example.com/appointment/123"
}
```

**Combined Data Sent to Backend:**
All enabled standard fields + all custom fields are merged into a single JSON object.

### Backend Communication

The background service worker POSTs this JSON to your configured backend URL with `Content-Type: application/json`.

### Dynamic HTML Injection

If your backend responds with:

```json
{
  "injectHtml": "<div>Your custom HTML here</div>"
}
```

The extension will automatically inject that HTML at the top of the page.

## Backend Requirements

Your backend endpoint should:

- Accept POST requests with JSON content
- Return JSON response (optionally with `injectHtml` field)
- Handle CORS if needed

### Example Backend Response

```json
{
  "injectHtml": "<div style='background: yellow; padding: 10px;'>Form injected by backend</div>",
  "status": "success"
}
```

## File Structure

```
├── manifest.json       # Extension manifest (Manifest V3)
├── content.js          # Content script (page data collection & HTML injection)
├── background.js       # Service worker (backend communication)
├── popup.html          # Configuration UI
├── popup.js            # Popup logic
├── create-icons.html   # Icon generator utility
├── icon16.png          # Extension icon (16x16)
├── icon48.png          # Extension icon (48x48)
├── icon128.png         # Extension icon (128x128)
└── README.md           # This file
```

## Error Handling

- **No Backend URL**: Extension logs a warning and does nothing
- **Backend Fetch Failure**: Error logged to console, page continues to load normally
- **Invalid URL**: Popup validates URL format before saving

## Development Notes

- HTML snapshot includes the full page HTML (truncation can be added later if needed for large pages)
- Extension runs on all URLs (`<all_urls>`)
- Backend URL is stored in `chrome.storage.sync` (syncs across user's devices)
- Content script runs at `document_idle` (after page load)

## Security Considerations

### Data Collection & Privacy

**What data is collected:**
- Only pages matching your configured URL patterns will have data collected
- Standard fields are opt-in per configuration (URL, title, meta description, selected text, HTML snapshot, timestamp)
- Custom fields extract only the specific elements you define with CSS selectors

**Where data goes:**
- All collected data is sent ONLY to your configured backend URL
- No data is sent to third parties
- No data is sent if no backend URL is configured
- Data is sent via HTTPS POST with JSON payload

**Important Privacy Notes:**
- ⚠️ **Sensitive Data**: Be careful with CSS selectors - avoid extracting password fields or credit card information
- ⚠️ **HTML Snapshot**: The full HTML snapshot includes ALL page content, including hidden elements
- ⚠️ **Selected Text**: Can capture any text the user selects on the page
- ✅ **No URL Tracking**: Only URLs matching your patterns are processed

### HTML Injection Security

**Backend HTML Injection:**
- The extension allows your backend to inject arbitrary HTML into pages
- This is a **powerful feature** but comes with **security responsibilities**

**Security Implications:**
- ✅ **Intentional by design**: This allows dynamic content insertion
- ⚠️ **Trust your backend**: Only use backends you control
- ⚠️ **HTTPS recommended**: Ensure backend uses HTTPS to prevent MITM attacks
- ⚠️ **Validate backend responses**: Compromised backends could inject malicious scripts

**Best Practices:**
1. Only configure backend URLs you fully trust and control
2. Use HTTPS for your backend endpoint
3. Implement authentication/authorization on your backend
4. Validate and sanitize any user-provided data before injecting HTML
5. Limit injected HTML to necessary content only

### Extension Permissions

**Required Permissions:**
- `storage` - Save backend URL and URL configurations
- `activeTab` - Access current tab for data collection
- `tabs` - Manage tab communication for visual picker
- `<all_urls>` - Collect data from any page (but only if pattern matches)

**Why `<all_urls>` is needed:**
- Allows the extension to work on any domain you configure
- Pattern matching happens client-side to determine if data should be collected
- Without this, you'd need to pre-list every domain in the manifest

### Recommendations for Sensitive Use Cases

If you're using this extension for healthcare, finance, or other sensitive data:

1. **Audit your CSS selectors** - Ensure you're not accidentally capturing passwords or SSNs
2. **Review URL patterns** - Be specific rather than using broad wildcards
3. **Secure your backend** - Use authentication, encryption, and access controls
4. **Disable HTML snapshot** - Uncheck "HTML Snapshot" if you don't need full page HTML
5. **Test in incognito** - Verify data collection behavior before production use
6. **Regular security reviews** - Periodically review what data you're collecting

### Storage & Sync

- Configurations are stored in `chrome.storage.sync` (syncs across user's Chrome instances)
- Storage is limited to 100 KB total, 8 KB per item
- The extension monitors storage usage and warns at 80%+ capacity
- No sensitive data is stored (only backend URL and CSS selectors)

---

## Troubleshooting

### Extension doesn't load
- Make sure all required files are present (manifest.json, icons, etc.)
- Check browser console for errors: Right-click extension icon → Inspect popup
- Try removing and re-loading the extension in chrome://extensions/

### Changes not taking effect
1. Go to chrome://extensions/
2. Find PageRelay
3. Click the reload icon ⟳
4. If still not working, remove and re-add the extension

### Visual Picker doesn't start
- Picker only works on regular web pages (not chrome://, edge://, or extension pages)
- Navigate to a real website first
- Check console (F12) for errors

### Custom fields return `null`
- CSS selector doesn't match any element on the page
- Element hasn't loaded yet (try reloading page)
- Test selector in browser console: `document.querySelector('.your-selector')`

### Backend not receiving data
1. Verify backend URL is configured (General tab)
2. At least one URL configuration must exist
3. Current page URL must match a pattern
4. Check backend is running and accessible
5. Open console (F12) - look for error messages

### Storage quota warning appears
- You're using 80%+ of the 100 KB storage limit
- Delete unused URL configurations
- Disable "HTML Snapshot" field (largest data collector)
- Export important configs as backup before deleting

---

## Tips for Finding CSS Selectors

### Method 1: Browser DevTools (Easiest)
1. Right-click the element you want to extract
2. Select **Inspect** (or press F12)
3. In DevTools, right-click the highlighted HTML
4. Select **Copy** → **Copy selector**
5. Paste into the CSS selector field

### Method 2: Use the Visual Picker (No CSS knowledge needed!)
1. Click **"Pick Fields from Page"** in configuration modal
2. Click on elements in the page
3. Extension generates selectors automatically

### Testing Your Selector
1. Open the page in your browser
2. Press F12 → Console tab
3. Type: `document.querySelector('.your-selector')`
4. If it returns an element → selector works ✓
5. If it returns `null` → selector doesn't match ✗

### Common Selector Patterns
```css
/* By class */
.meeting-time
.product-price

/* By ID */
#price
#meeting-details

/* Nested elements */
.product-card .price
.article-meta .author

/* By attribute */
[data-price]
[data-meeting-id]
```

---

## URL Pattern Examples

```
Exact URL:
https://example.com/meetings

Wildcard at end:
https://example.com/meetings/*
Matches: /meetings/123, /meetings/abc/details

Wildcard in middle:
https://example.com/*/meetings
Matches: /user/meetings, /admin/meetings

Subdomain wildcard:
https://*.example.com/*
Matches: app.example.com, shop.example.com

Protocol wildcard:
*://example.com/*
Matches: http:// or https://
```

---

## Development

### File Structure
```
claude/
├── manifest.json          # Extension configuration
├── utils.js              # Shared utilities & validation
├── popup.html            # Configuration UI
├── popup.js              # Configuration logic
├── content.js            # Data collection script
├── picker.js             # Visual element picker
├── background.js         # Backend communication
├── icon*.png             # Extension icons
└── README.md             # This file
```

### Testing
1. Start the test backend:
   ```bash
   node test-backend.js
   ```
2. Configure backend URL: `http://localhost:3000/api/page-data`
3. Create a test configuration
4. Visit a matching URL
5. Check terminal for received data

### Making Changes
1. Edit the relevant files
2. Go to chrome://extensions/
3. Click reload icon ⟳ for PageRelay
4. Test your changes

---

## License

This is a minimal implementation for the Percix project.
