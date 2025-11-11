// Background service worker - manages backend communication with configuration

// Import constants (for service worker compatibility)
const MESSAGE_TYPES = {
  PAGE_DATA: 'PAGE_DATA',
  START_PICKER: 'START_PICKER',
  STOP_PICKER: 'STOP_PICKER',
  PICKER_DONE: 'PICKER_DONE'
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === MESSAGE_TYPES.PAGE_DATA) {
    handlePageData(message.data, sendResponse);
    return true; // Keep message channel open for async response
  }
});

async function handlePageData(pageData, sendResponse) {
  try {
    // Get backend URL from storage
    const { backendUrl } = await chrome.storage.sync.get('backendUrl');

    if (!backendUrl) {
      console.warn('PageRelay: No backend URL configured. Please set one in the extension popup.');
      sendResponse({ error: 'No backend URL configured' });
      return;
    }

    console.log('PageRelay: Sending data to backend:', backendUrl);
    console.log('PageRelay: Fields included:', Object.keys(pageData));

    // Send data to backend
    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(pageData)
    });

    if (!response.ok) {
      throw new Error(`Backend responded with status ${response.status}`);
    }

    const data = await response.json();

    console.log('PageRelay: Backend response received');

    // Send backend response back to content script
    sendResponse({
      success: true,
      injectHtml: data.injectHtml || null
    });

  } catch (error) {
    console.error('PageRelay: Error communicating with backend:', error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}
