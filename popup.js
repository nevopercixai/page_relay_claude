// Enhanced popup script - Per-URL field configuration

let currentEditIndex = -1;
let customFieldsCount = 0;

document.addEventListener('DOMContentLoaded', async () => {
  await loadConfiguration();
  await updateStorageQuota();

  // Tab switching
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  // Save backend URL
  document.getElementById('saveGeneral').addEventListener('click', saveBackendUrl);

  // Add URL configuration
  document.getElementById('addUrlConfig').addEventListener('click', () => openUrlConfigModal());

  // Modal actions
  document.getElementById('cancelModal').addEventListener('click', closeModal);
  document.getElementById('saveUrlConfig').addEventListener('click', saveUrlConfig);
  document.getElementById('addCustomField').addEventListener('click', addCustomFieldInput);

  // Pick fields from page button (will be set when modal opens)
  // Moved to openUrlConfigModal function

  // Listen for picked fields from content script
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === MESSAGE_TYPES.PICKER_DONE) {
      handlePickedFields(message.fields);
      sendResponse({ success: true });
    }
    return true;
  });
});

// Tab switching
function switchTab(tabName) {
  document.querySelectorAll('.tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.toggle('active', content.dataset.content === tabName);
  });
}

// Load configuration
async function loadConfiguration() {
  const config = await chrome.storage.sync.get({
    backendUrl: '',
    urlConfigs: []
  });

  document.getElementById('backendUrl').value = config.backendUrl || '';
  renderUrlConfigs(config.urlConfigs || []);
}

// Save backend URL
async function saveBackendUrl() {
  const url = document.getElementById('backendUrl').value.trim();

  if (!url) {
    showStatus('Please enter a backend URL', 'error');
    return;
  }

  try {
    new URL(url);
  } catch (e) {
    showStatus('Please enter a valid URL', 'error');
    return;
  }

  await chrome.storage.sync.set({ backendUrl: url });
  showStatus('Backend URL saved successfully!', 'success');
}

// Render URL configurations
function renderUrlConfigs(configs) {
  const listContainer = document.getElementById('urlConfigList');

  if (!configs || configs.length === 0) {
    listContainer.innerHTML = `
      <div class="empty-state">
        No URL configurations yet.<br>
        Click "Add Configuration" to create one.
      </div>
    `;
    return;
  }

  listContainer.innerHTML = configs.map((config, index) => {
    const standardFields = Object.keys(config.fields || {})
      .filter(key => config.fields[key])
      .map(key => `<span class="field-badge">${key}</span>`)
      .join(' ');

    const customFields = (config.customFields || [])
      .map(cf => `<span class="custom-field-badge">${cf.name}</span>`)
      .join(' ');

    return `
      <div class="url-config-item" data-index="${index}">
        <div class="url-config-header">
          <div>
            <div class="url-config-name">${escapeHtml(config.name)}</div>
            <div class="url-config-pattern">${escapeHtml(config.urlPattern)}</div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="button-secondary edit-config-btn">Edit</button>
            <button class="button-danger delete-config-btn">Delete</button>
          </div>
        </div>
        <div class="url-config-fields">
          ${standardFields}
          ${customFields}
        </div>
      </div>
    `;
  }).join('');

  // Add event listeners using delegation
  listContainer.querySelectorAll('.edit-config-btn').forEach((btn, idx) => {
    btn.addEventListener('click', () => editUrlConfig(idx));
  });

  listContainer.querySelectorAll('.delete-config-btn').forEach((btn, idx) => {
    btn.addEventListener('click', () => deleteUrlConfig(idx));
  });
}

// Open modal to add/edit URL config
function openUrlConfigModal(index = -1) {
  currentEditIndex = index;
  const modal = document.getElementById('urlConfigModal');

  if (index === -1) {
    // Adding new
    document.getElementById('modalTitle').textContent = 'Add URL Configuration';
    document.getElementById('configName').value = '';
    document.getElementById('configPattern').value = '';
    resetFieldCheckboxes();
    clearCustomFields();
  } else {
    // Editing existing
    chrome.storage.sync.get('urlConfigs', ({ urlConfigs }) => {
      const config = urlConfigs[index];
      document.getElementById('modalTitle').textContent = 'Edit URL Configuration';
      document.getElementById('configName').value = config.name;
      document.getElementById('configPattern').value = config.urlPattern;

      // Set field checkboxes
      const fields = config.fields || {};
      Object.keys(fields).forEach(fieldName => {
        const checkbox = document.getElementById(`config-field-${fieldName}`);
        if (checkbox) checkbox.checked = fields[fieldName];
      });

      // Set custom fields
      clearCustomFields();
      (config.customFields || []).forEach(cf => {
        addCustomFieldInput(cf.name, cf.selector, cf.attribute || 'textContent');
      });
    });
  }

  modal.classList.add('active');

  // Add URL pattern preview listener
  const patternInput = document.getElementById('configPattern');
  const previewDiv = document.getElementById('patternPreview');

  const updatePreview = () => {
    const pattern = patternInput.value.trim();
    if (!pattern) {
      previewDiv.innerHTML = '';
      return;
    }

    const validation = validateUrlPattern(pattern);
    if (validation.valid) {
      previewDiv.innerHTML = `<span style="color: #0f9d58;">✓ Valid pattern</span><br>Examples: ${validation.examples.join(', ')}`;
    } else {
      previewDiv.innerHTML = `<span style="color: #d32f2f;">✗ ${validation.error}</span>`;
    }
  };

  // Update preview on input
  patternInput.removeEventListener('input', updatePreview); // Remove old listener
  patternInput.addEventListener('input', updatePreview);
  updatePreview(); // Initial preview

  // Attach pick fields button listener (after modal is shown)
  const pickFieldsBtn = document.getElementById('pickFieldsBtn');
  if (pickFieldsBtn) {
    // Remove old listener if exists
    const newBtn = pickFieldsBtn.cloneNode(true);
    pickFieldsBtn.parentNode.replaceChild(newBtn, pickFieldsBtn);
    // Add new listener
    newBtn.addEventListener('click', startFieldPicker);
  }
}

// Close modal
function closeModal() {
  document.getElementById('urlConfigModal').classList.remove('active');
  currentEditIndex = -1;
}

// Reset field checkboxes to defaults
function resetFieldCheckboxes() {
  document.getElementById('config-field-url').checked = true;
  document.getElementById('config-field-title').checked = true;
  document.getElementById('config-field-metaDescription').checked = false;
  document.getElementById('config-field-selectedText').checked = false;
  document.getElementById('config-field-htmlSnapshot').checked = false;
  document.getElementById('config-field-timestamp').checked = true;
}

// Clear custom fields
function clearCustomFields() {
  document.getElementById('customFieldsList').innerHTML = '';
  customFieldsCount = 0;
}

// Add custom field input
function addCustomFieldInput(name = '', selector = '', attribute = 'textContent') {
  const fieldId = customFieldsCount++;
  const container = document.getElementById('customFieldsList');

  const div = document.createElement('div');
  div.className = 'custom-field-item';
  div.dataset.fieldId = fieldId;
  div.innerHTML = `
    <input type="text" placeholder="Field name (e.g., meetingTime)" value="${escapeHtml(name)}" data-role="name">
    <input type="text" placeholder="CSS selector (e.g., .meeting-time)" value="${escapeHtml(selector)}" data-role="selector">
    <select data-role="attribute">
      <option value="textContent" ${attribute === 'textContent' ? 'selected' : ''}>Text</option>
      <option value="href" ${attribute === 'href' ? 'selected' : ''}>Link (href)</option>
      <option value="value" ${attribute === 'value' ? 'selected' : ''}>Value</option>
      <option value="src" ${attribute === 'src' ? 'selected' : ''}>Source (src)</option>
    </select>
    <button class="button-danger" onclick="removeCustomField(${fieldId})">Remove</button>
  `;

  container.appendChild(div);
}

// Remove custom field
window.removeCustomField = function(fieldId) {
  const item = document.querySelector(`[data-field-id="${fieldId}"]`);
  if (item) item.remove();
};

// Save URL configuration
async function saveUrlConfig() {
  const name = document.getElementById('configName').value.trim();
  const pattern = document.getElementById('configPattern').value.trim();

  if (!name) {
    alert('Please enter a configuration name');
    return;
  }

  if (!pattern) {
    alert('Please enter a URL pattern');
    return;
  }

  // Validate URL pattern
  const patternValidation = validateUrlPattern(pattern);
  if (!patternValidation.valid) {
    alert(`Invalid URL pattern: ${patternValidation.error}`);
    return;
  }

  // Get selected fields
  const fields = {};
  ['url', 'title', 'metaDescription', 'selectedText', 'htmlSnapshot', 'timestamp'].forEach(fieldName => {
    const checkbox = document.getElementById(`config-field-${fieldName}`);
    fields[fieldName] = checkbox ? checkbox.checked : false;
  });

  // Get custom fields with validation
  const customFields = [];
  const fieldNames = new Set();
  let validationError = null;

  document.querySelectorAll('#customFieldsList .custom-field-item').forEach(item => {
    const fieldName = item.querySelector('[data-role="name"]').value.trim();
    const selector = item.querySelector('[data-role="selector"]').value.trim();
    const attribute = item.querySelector('[data-role="attribute"]').value;

    if (fieldName && selector) {
      // Check for duplicate field names
      if (fieldNames.has(fieldName)) {
        validationError = `Duplicate field name: "${fieldName}"`;
        return;
      }

      // Validate CSS selector
      const selectorValidation = validateCssSelector(selector);
      if (!selectorValidation.valid) {
        validationError = `Invalid CSS selector for "${fieldName}": ${selectorValidation.error}`;
        return;
      }

      fieldNames.add(fieldName);
      customFields.push({ name: fieldName, selector, attribute });
    }
  });

  if (validationError) {
    alert(validationError);
    return;
  }

  const config = { name, urlPattern: pattern, fields, customFields };

  // Get existing configs
  const { urlConfigs = [] } = await chrome.storage.sync.get('urlConfigs');

  if (currentEditIndex === -1) {
    // Adding new
    urlConfigs.push(config);
  } else {
    // Editing existing
    urlConfigs[currentEditIndex] = config;
  }

  await chrome.storage.sync.set({ urlConfigs });
  await loadConfiguration();
  await updateStorageQuota(); // Update storage indicator
  closeModal();
  showStatus('Configuration saved!', 'success');
}

// Edit URL config
function editUrlConfig(index) {
  openUrlConfigModal(index);
}

// Delete URL config
async function deleteUrlConfig(index) {
  if (!confirm('Are you sure you want to delete this configuration?')) {
    return;
  }

  const { urlConfigs = [] } = await chrome.storage.sync.get('urlConfigs');
  urlConfigs.splice(index, 1);
  await chrome.storage.sync.set({ urlConfigs });
  await loadConfiguration();
  await updateStorageQuota(); // Update storage indicator
  showStatus('Configuration deleted', 'success');
}

// Show status message
function showStatus(message, type) {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;

  if (type === 'success') {
    setTimeout(() => {
      statusDiv.style.display = 'none';
    }, 3000);
  }
}

// Start field picker in current tab
async function startFieldPicker() {
  try {
    // Get current active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      alert('Cannot find active tab');
      return;
    }

    // Send message to content script to start picker
    chrome.tabs.sendMessage(tab.id, { type: MESSAGE_TYPES.START_PICKER }, (response) => {
      if (chrome.runtime.lastError) {
        alert('Error starting picker. Make sure you are on a web page (not chrome:// or extension pages)');
        return;
      }

      // Only close popup if picker started successfully
      if (response && response.success) {
        window.close();
      }
    });
  } catch (error) {
    console.error('Error starting picker:', error);
    alert('Error starting picker: ' + error.message);
  }
}

// Handle fields picked from page
function handlePickedFields(fields) {
  if (!fields || fields.length === 0) return;

  // Clear existing custom fields
  clearCustomFields();

  // Add picked fields
  fields.forEach(field => {
    addCustomFieldInput(field.name, field.selector, field.attribute);
  });

  alert(`Added ${fields.length} field(s) from page!`);
}

// Escape HTML
// escapeHtml is now imported from utils.js

/**
 * Updates the storage quota display in the UI
 */
async function updateStorageQuota() {
  try {
    const stats = await getStorageStats();
    const quotaDiv = document.getElementById('storageQuota');
    const percentSpan = document.getElementById('storagePercent');
    const barDiv = document.getElementById('storageBar');

    if (quotaDiv && percentSpan && barDiv) {
      // Show the quota indicator
      quotaDiv.style.display = 'block';

      // Update percentage text
      percentSpan.textContent = `${stats.percentUsed}%`;

      // Update progress bar
      barDiv.style.width = `${stats.percentUsed}%`;

      // Change color based on usage
      if (stats.isNearLimit) {
        barDiv.style.background = '#f4b400'; // Orange warning
        quotaDiv.style.background = '#fff3cd';
        quotaDiv.style.border = '1px solid #f4b400';
      } else if (stats.percentUsed > 90) {
        barDiv.style.background = '#d32f2f'; // Red critical
        quotaDiv.style.background = '#ffebee';
        quotaDiv.style.border = '1px solid #d32f2f';
      } else {
        barDiv.style.background = '#4285f4'; // Blue normal
        quotaDiv.style.background = '#e8f0fe';
        quotaDiv.style.border = '1px solid #4285f4';
      }
    }
  } catch (error) {
    console.warn('PageRelay: Error getting storage stats:', error);
  }
}
