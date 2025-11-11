/**
 * PageRelay - Shared Utilities
 * Common functions and constants used across the extension
 */

// =============================================================================
// CONSTANTS
// =============================================================================

/**
 * Z-index values for layering extension UI elements
 * @const {Object}
 */
const Z_INDEX = {
  /** Injected HTML content from backend */
  INJECTED_CONTENT: 999999,
  /** Picker highlight overlay */
  PICKER_HIGHLIGHT: 999998,
  /** Picker control panel */
  PICKER_PANEL: 1000000
};

/**
 * Message types for Chrome extension messaging
 * @const {Object}
 */
const MESSAGE_TYPES = {
  /** Page data collection message */
  PAGE_DATA: 'PAGE_DATA',
  /** Start visual picker */
  START_PICKER: 'START_PICKER',
  /** Stop visual picker */
  STOP_PICKER: 'STOP_PICKER',
  /** Picker completed with selected fields */
  PICKER_DONE: 'PICKER_DONE'
};

/**
 * Storage keys for chrome.storage.sync
 * @const {Object}
 */
const STORAGE_KEYS = {
  BACKEND_URL: 'backendUrl',
  URL_CONFIGS: 'urlConfigs'
};

/**
 * Storage quota limits for chrome.storage.sync
 * @const {Object}
 */
const STORAGE_LIMITS = {
  /** Maximum total bytes (100 KB) */
  QUOTA_BYTES: 102400,
  /** Maximum bytes per item (8 KB) */
  QUOTA_BYTES_PER_ITEM: 8192,
  /** Warning threshold (80% of quota) */
  WARNING_THRESHOLD: 81920
};

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Escapes HTML special characters to prevent XSS
 * @param {string} text - Text to escape
 * @returns {string} HTML-escaped text
 *
 * @example
 * escapeHtml('<script>alert("xss")</script>')
 * // Returns: '&lt;script&gt;alert("xss")&lt;/script&gt;'
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Matches a URL against a pattern with wildcard support
 * Supports Chrome extension match patterns:
 * - <all_urls> matches any URL
 * - * wildcard matches any string
 * - ? wildcard matches any single character
 * - *:// matches any protocol (http, https, file, ftp)
 *
 * @param {string} url - The URL to test
 * @param {string} pattern - The pattern to match against
 * @returns {boolean} True if URL matches pattern
 *
 * @example
 * matchesPattern('https://example.com/page', 'https://example.com/*')
 * // Returns: true
 *
 * @example
 * matchesPattern('https://example.com', '*://example.com')
 * // Returns: true
 */
function matchesPattern(url, pattern) {
  if (pattern === '<all_urls>') {
    return true;
  }

  // Convert pattern to regex
  let regexPattern = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&') // Escape special chars
    .replace(/\*/g, '.*')  // * becomes .*
    .replace(/\?/g, '.');  // ? becomes .

  // Handle protocol wildcards
  regexPattern = regexPattern.replace(/^\\\*:/, '(?:http|https|file|ftp):');

  try {
    const regex = new RegExp('^' + regexPattern + '$');
    return regex.test(url);
  } catch (e) {
    console.warn('PageRelay: Invalid pattern:', pattern, e);
    return false;
  }
}

/**
 * Validates if a string is a valid CSS selector
 * @param {string} selector - The CSS selector to validate
 * @returns {{valid: boolean, error: string|null}} Validation result
 *
 * @example
 * validateCssSelector('.my-class')
 * // Returns: { valid: true, error: null }
 *
 * @example
 * validateCssSelector('..invalid')
 * // Returns: { valid: false, error: "Failed to execute 'querySelector'..." }
 */
function validateCssSelector(selector) {
  if (!selector || selector.trim() === '') {
    return { valid: false, error: 'Selector cannot be empty' };
  }

  try {
    document.createDocumentFragment().querySelector(selector);
    return { valid: true, error: null };
  } catch (e) {
    return { valid: false, error: e.message };
  }
}

/**
 * Validates if a pattern is valid for URL matching
 * @param {string} pattern - The URL pattern to validate
 * @returns {{valid: boolean, error: string|null, examples: string[]}} Validation result with example matches
 *
 * @example
 * validateUrlPattern('https://example.com/*')
 * // Returns: { valid: true, error: null, examples: ['https://example.com/page', ...] }
 */
function validateUrlPattern(pattern) {
  if (!pattern || pattern.trim() === '') {
    return { valid: false, error: 'Pattern cannot be empty', examples: [] };
  }

  if (pattern === '<all_urls>') {
    return {
      valid: true,
      error: null,
      examples: ['Matches all URLs']
    };
  }

  // Test the pattern
  try {
    const regexPattern = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.')
      .replace(/^\\\*:/, '(?:http|https|file|ftp):');

    new RegExp('^' + regexPattern + '$');

    // Generate example matches
    const examples = generateExampleMatches(pattern);

    return { valid: true, error: null, examples };
  } catch (e) {
    return { valid: false, error: e.message, examples: [] };
  }
}

/**
 * Generates example URLs that would match a given pattern
 * @param {string} pattern - The URL pattern
 * @returns {string[]} Array of example URLs
 * @private
 */
function generateExampleMatches(pattern) {
  const examples = [];

  // Extract protocol
  const protocolMatch = pattern.match(/^([^:]+):/);
  const protocol = protocolMatch ? protocolMatch[1].replace('*', 'https') : 'https';

  // Extract domain
  const domainMatch = pattern.match(/:\/\/([^\/]+)/);
  const domain = domainMatch ? domainMatch[1].replace('*', 'example') : 'example.com';

  // Extract path
  const pathMatch = pattern.match(/:\/\/[^\/]+(\/.*)$/);
  const path = pathMatch ? pathMatch[1].replace('*', 'page') : '';

  examples.push(`${protocol}://${domain}${path}`);

  // Add a variant with different path if wildcard present
  if (path.includes('*') || path.includes('?')) {
    const altPath = path.replace('*', 'another/path').replace('?', 'x');
    examples.push(`${protocol}://${domain}${altPath}`);
  }

  return examples.slice(0, 3); // Max 3 examples
}

/**
 * Gets current storage usage statistics
 * @returns {Promise<{bytesInUse: number, percentUsed: number, isNearLimit: boolean}>} Storage stats
 *
 * @example
 * const stats = await getStorageStats();
 * console.log(`Using ${stats.percentUsed}% of storage`);
 */
async function getStorageStats() {
  return new Promise((resolve) => {
    chrome.storage.sync.getBytesInUse(null, (bytesInUse) => {
      const percentUsed = (bytesInUse / STORAGE_LIMITS.QUOTA_BYTES) * 100;
      const isNearLimit = bytesInUse >= STORAGE_LIMITS.WARNING_THRESHOLD;

      resolve({
        bytesInUse,
        percentUsed: Math.round(percentUsed),
        isNearLimit
      });
    });
  });
}

/**
 * Throttles a function to execute at most once per specified delay
 * @param {Function} func - Function to throttle
 * @param {number} delay - Minimum milliseconds between executions
 * @returns {Function} Throttled function
 *
 * @example
 * const throttledScroll = throttle(() => console.log('scrolled'), 100);
 * window.addEventListener('scroll', throttledScroll);
 */
function throttle(func, delay) {
  let lastCall = 0;
  let timeout = null;

  return function(...args) {
    const now = Date.now();
    const timeSinceLastCall = now - lastCall;

    if (timeSinceLastCall >= delay) {
      lastCall = now;
      func.apply(this, args);
    } else {
      if (timeout) clearTimeout(timeout);
      timeout = setTimeout(() => {
        lastCall = Date.now();
        func.apply(this, args);
      }, delay - timeSinceLastCall);
    }
  };
}

/**
 * Standardized error handler for extension errors
 * @param {string} context - Where the error occurred
 * @param {Error} error - The error object
 * @param {boolean} showToUser - Whether to show error to user
 */
function handleError(context, error, showToUser = false) {
  console.error(`PageRelay Error [${context}]:`, error);

  if (showToUser && typeof alert !== 'undefined') {
    alert(`Error: ${error.message}\n\nContext: ${context}`);
  }
}

// =============================================================================
// EXPORTS (for environments that support modules)
// =============================================================================

// Check if we're in a module environment
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    Z_INDEX,
    MESSAGE_TYPES,
    STORAGE_KEYS,
    STORAGE_LIMITS,
    escapeHtml,
    matchesPattern,
    validateCssSelector,
    validateUrlPattern,
    getStorageStats,
    throttle,
    handleError
  };
}
