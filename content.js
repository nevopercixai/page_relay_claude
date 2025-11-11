// Content script - Per-URL field collection with custom selectors

(function() {
  'use strict';

  // Collect standard page data based on enabled fields
  function collectStandardData(enabledFields) {
    const data = {};

    if (enabledFields.url) {
      data.url = window.location.href;
    }

    if (enabledFields.title) {
      data.title = document.title;
    }

    if (enabledFields.metaDescription) {
      const metaDesc = document.querySelector('meta[name="description"]');
      data.metaDescription = metaDesc ? metaDesc.getAttribute('content') || '' : '';
    }

    if (enabledFields.selectedText) {
      data.selectedText = window.getSelection().toString();
    }

    if (enabledFields.htmlSnapshot) {
      data.htmlSnapshot = document.documentElement.outerHTML;
    }

    if (enabledFields.timestamp) {
      data.timestamp = new Date().toISOString();
    }

    return data;
  }

  // Collect custom fields using CSS selectors
  function collectCustomFields(customFields) {
    const data = {};

    if (!customFields || customFields.length === 0) {
      return data;
    }

    customFields.forEach(field => {
      try {
        const element = document.querySelector(field.selector);
        if (element) {
          const attribute = field.attribute || 'textContent';
          data[field.name] = element[attribute] || '';
        } else {
          data[field.name] = null; // Element not found
        }
      } catch (e) {
        console.warn(`PageRelay: Error collecting custom field "${field.name}":`, e);
        data[field.name] = null;
      }
    });

    return data;
  }

  // Inject HTML at the top of the page
  function injectHtml(html) {
    if (!html) return;

    const container = document.createElement('div');
    container.innerHTML = html;
    container.style.cssText = `width: 100%; z-index: ${Z_INDEX.INJECTED_CONTENT};`;

    if (document.body) {
      document.body.insertBefore(container, document.body.firstChild);
    }
  }

  // matchesPattern is now imported from utils.js

  // Find matching URL configuration
  async function getMatchingConfig() {
    const config = await chrome.storage.sync.get({
      backendUrl: '',
      urlConfigs: []
    });

    if (!config.backendUrl) {
      console.warn('PageRelay: No backend URL configured.');
      return null;
    }

    const currentUrl = window.location.href;
    const urlConfigs = config.urlConfigs || [];

    // Find first matching configuration
    const matchingConfig = urlConfigs.find(urlConfig =>
      matchesPattern(currentUrl, urlConfig.urlPattern)
    );

    if (!matchingConfig) {
      console.log('PageRelay: No matching URL configuration found for:', currentUrl);
      return null;
    }

    console.log('PageRelay: Matched configuration:', matchingConfig.name);
    return matchingConfig;
  }

  // Send page data to background script
  async function sendPageData() {
    // Get matching configuration
    const config = await getMatchingConfig();

    if (!config) {
      return; // No matching config, don't collect data
    }

    // Collect standard fields
    const standardData = collectStandardData(config.fields || {});

    // Collect custom fields
    const customData = collectCustomFields(config.customFields || []);

    // Merge data
    const pageData = { ...standardData, ...customData };

    console.log('PageRelay: Collecting data with fields:', Object.keys(pageData));

    chrome.runtime.sendMessage(
      { type: MESSAGE_TYPES.PAGE_DATA, data: pageData },
      (response) => {
        if (chrome.runtime.lastError) {
          console.warn('PageRelay: Error sending data:', chrome.runtime.lastError.message);
          return;
        }

        // If backend returned HTML to inject, insert it
        if (response && response.injectHtml) {
          injectHtml(response.injectHtml);
        }
      }
    );
  }

  // Run on page load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sendPageData);
  } else {
    sendPageData();
  }
})();
