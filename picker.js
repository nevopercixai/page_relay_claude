// Visual element picker - Click on elements to select them

(function() {
  'use strict';

  let pickerActive = false;
  let hoveredElement = null;
  let selectedElements = [];
  let overlay = null;
  let panel = null;

  // Initialize picker
  function initPicker() {
    if (pickerActive) return;

    pickerActive = true;
    createOverlay();
    createPanel();
    attachEventListeners();

    console.log('PageRelay Picker: Active - Click on elements to select fields');
  }

  // Stop picker
  function stopPicker() {
    if (!pickerActive) return;

    pickerActive = false;
    removeOverlay();
    removePanel();
    removeEventListeners();
    hoveredElement = null;
    selectedElements = [];

    console.log('PageRelay Picker: Stopped');
  }

  // Create visual overlay
  function createOverlay() {
    overlay = document.createElement('div');
    overlay.id = 'pagerelay-picker-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(66, 133, 244, 0.1);
      z-index: ${Z_INDEX.PICKER_HIGHLIGHT};
      pointer-events: none;
      cursor: crosshair;
    `;
    document.body.appendChild(overlay);
  }

  // Remove overlay
  function removeOverlay() {
    if (overlay && overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
      overlay = null;
    }
  }

  // Create control panel
  function createPanel() {
    panel = document.createElement('div');
    panel.id = 'pagerelay-picker-panel';
    panel.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: white;
      border: 2px solid #4285f4;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      z-index: ${Z_INDEX.PICKER_PANEL};
      min-width: 300px;
      max-width: 400px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
    `;

    panel.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
        <h3 style="margin: 0; color: #333; font-size: 16px;">PageRelay Field Picker</h3>
        <button id="pagerelay-picker-close" style="
          background: #dc3545;
          color: white;
          border: none;
          border-radius: 4px;
          padding: 5px 10px;
          cursor: pointer;
          font-size: 12px;
        ">✕ Close</button>
      </div>

      <div style="background: #e3f2fd; padding: 10px; border-radius: 4px; margin-bottom: 15px; font-size: 12px; color: #555;">
        <strong>How to use:</strong><br>
        1. Hover over elements to highlight<br>
        2. Click to select<br>
        3. Enter field name in prompt<br>
        4. Click "Done" when finished
      </div>

      <div id="pagerelay-selected-list" style="margin-bottom: 15px; max-height: 200px; overflow-y: auto;">
        <div style="font-weight: 500; color: #666; margin-bottom: 8px; font-size: 13px;">Selected Fields (0):</div>
        <div id="pagerelay-selected-items"></div>
      </div>

      <div style="display: flex; gap: 10px;">
        <button id="pagerelay-picker-done" style="
          flex: 1;
          background: #4285f4;
          color: white;
          border: none;
          border-radius: 4px;
          padding: 10px;
          cursor: pointer;
          font-weight: 500;
        ">Done</button>
        <button id="pagerelay-picker-cancel" style="
          flex: 1;
          background: #f0f0f0;
          color: #333;
          border: 1px solid #ccc;
          border-radius: 4px;
          padding: 10px;
          cursor: pointer;
        ">Cancel</button>
      </div>
    `;

    document.body.appendChild(panel);

    // Attach panel button listeners
    document.getElementById('pagerelay-picker-close').addEventListener('click', cancelPicker);
    document.getElementById('pagerelay-picker-done').addEventListener('click', finishPicker);
    document.getElementById('pagerelay-picker-cancel').addEventListener('click', cancelPicker);
  }

  // Remove panel
  function removePanel() {
    if (panel && panel.parentNode) {
      panel.parentNode.removeChild(panel);
      panel = null;
    }
  }

  // Get CSS selector for element
  function getSelector(element) {
    // Try ID first
    if (element.id) {
      return `#${element.id}`;
    }

    // Try class
    if (element.className && typeof element.className === 'string') {
      const classes = element.className.split(' ').filter(c => c.trim());
      if (classes.length > 0) {
        return `.${classes[0]}`;
      }
    }

    // Build path
    const path = [];
    let current = element;

    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();

      if (current.id) {
        selector = `#${current.id}`;
        path.unshift(selector);
        break;
      }

      if (current.className && typeof current.className === 'string') {
        const classes = current.className.split(' ').filter(c => c.trim());
        if (classes.length > 0) {
          selector += `.${classes[0]}`;
        }
      }

      path.unshift(selector);
      current = current.parentElement;
    }

    return path.join(' > ');
  }

  // Highlight element on hover
  function highlightElement(element) {
    if (!element || element === hoveredElement) return;
    if (element.id === 'pagerelay-picker-panel' || element.closest('#pagerelay-picker-panel')) return;

    // Remove previous highlight
    if (hoveredElement) {
      hoveredElement.style.outline = '';
      hoveredElement.style.backgroundColor = '';
    }

    // Add new highlight
    element.style.outline = '2px solid #4285f4';
    element.style.backgroundColor = 'rgba(66, 133, 244, 0.1)';

    hoveredElement = element;
  }

  // Remove highlight
  function removeHighlight() {
    if (hoveredElement) {
      hoveredElement.style.outline = '';
      hoveredElement.style.backgroundColor = '';
      hoveredElement = null;
    }
  }

  // Handle element click
  function handleElementClick(event) {
    if (!pickerActive) return;

    // Ignore clicks on picker panel
    if (event.target.closest('#pagerelay-picker-panel')) return;

    event.preventDefault();
    event.stopPropagation();

    const element = event.target;

    // Get element info
    const selector = getSelector(element);
    const preview = element.textContent.trim().substring(0, 50);
    const tagName = element.tagName.toLowerCase();

    // Prompt for field name
    const fieldName = prompt(
      `Enter a name for this field:\n\n` +
      `Element: <${tagName}>\n` +
      `Selector: ${selector}\n` +
      `Preview: "${preview}${preview.length >= 50 ? '...' : ''}"`,
      suggestFieldName(selector, preview)
    );

    if (!fieldName) return;

    // Determine attribute
    let attribute = 'textContent';
    if (tagName === 'a') {
      attribute = 'href';
    } else if (tagName === 'img') {
      attribute = 'src';
    } else if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
      attribute = 'value';
    }

    // Add to selected list
    selectedElements.push({
      name: fieldName.trim(),
      selector: selector,
      attribute: attribute,
      preview: preview
    });

    // Update panel
    updateSelectedList();

    // Add persistent highlight
    element.style.outline = '2px dashed #28a745';
    element.style.backgroundColor = 'rgba(40, 167, 69, 0.1)';
  }

  // Suggest field name based on selector/content
  function suggestFieldName(selector, preview) {
    // Try to extract from class name
    const classMatch = selector.match(/\.([a-zA-Z][a-zA-Z0-9-]*)/);
    if (classMatch) {
      return classMatch[1].replace(/-/g, '_');
    }

    // Try to extract from ID
    const idMatch = selector.match(/#([a-zA-Z][a-zA-Z0-9-]*)/);
    if (idMatch) {
      return idMatch[1].replace(/-/g, '_');
    }

    // Use preview
    const words = preview.split(/\s+/).filter(w => w.length > 0);
    if (words.length > 0) {
      return words[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    return 'field';
  }

  // Update selected list in panel
  function updateSelectedList() {
    const container = document.getElementById('pagerelay-selected-items');
    const countLabel = document.querySelector('#pagerelay-selected-list > div');

    countLabel.textContent = `Selected Fields (${selectedElements.length}):`;

    if (selectedElements.length === 0) {
      container.innerHTML = '<div style="color: #999; font-size: 12px; padding: 10px; text-align: center;">No fields selected yet</div>';
      return;
    }

    container.innerHTML = selectedElements.map((field, index) => `
      <div style="
        background: #f8f9fa;
        padding: 8px;
        margin-bottom: 6px;
        border-radius: 4px;
        font-size: 12px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      ">
        <div style="flex: 1;">
          <div style="font-weight: 600; color: #333;">${escapeHtml(field.name)}</div>
          <div style="color: #666; font-family: monospace; font-size: 11px; margin-top: 3px;">${escapeHtml(field.selector)}</div>
        </div>
        <button onclick="window.pagerelayRemoveField(${index})" style="
          background: #dc3545;
          color: white;
          border: none;
          border-radius: 3px;
          padding: 4px 8px;
          cursor: pointer;
          font-size: 11px;
        ">✕</button>
      </div>
    `).join('');
  }

  // Remove field from list
  window.pagerelayRemoveField = function(index) {
    selectedElements.splice(index, 1);
    updateSelectedList();
  };

  // Finish picking and send to popup
  function finishPicker() {
    if (selectedElements.length === 0) {
      alert('No fields selected. Click on elements in the page to select them.');
      return;
    }

    // Send selected fields to popup
    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.PICKER_DONE,
      fields: selectedElements
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('PageRelay Picker: Error sending fields:', chrome.runtime.lastError);
      }
    });

    stopPicker();
  }

  // Cancel picking
  function cancelPicker() {
    if (selectedElements.length > 0) {
      if (!confirm('Cancel and discard selected fields?')) {
        return;
      }
    }

    stopPicker();
  }

  // Event listeners
  function handleMouseMove(event) {
    if (!pickerActive) return;
    if (event.target.closest('#pagerelay-picker-panel')) {
      removeHighlight();
      return;
    }

    highlightElement(event.target);
  }

  function attachEventListeners() {
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('click', handleElementClick, true);
  }

  function removeEventListeners() {
    document.removeEventListener('mousemove', handleMouseMove, true);
    document.removeEventListener('click', handleElementClick, true);
  }

  // escapeHtml is now imported from utils.js

  // Listen for messages from popup to start/stop picker
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === MESSAGE_TYPES.START_PICKER) {
      initPicker();
      sendResponse({ success: true });
    } else if (message.type === MESSAGE_TYPES.STOP_PICKER) {
      stopPicker();
      sendResponse({ success: true });
    }
    return true;
  });

  console.log('PageRelay: Picker script loaded');
})();
