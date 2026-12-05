// API_URL empty = demo mode (works offline with synthetic data). Build with: API_URL='<web app /exec url>' ./build.sh
export const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbzHmXsNPd7L0E4Zm-3e7IP9VpjOkSRDJIbwsMabTyHWCGxrnjsPL2pjQIh4zqkFFA0JJg/exec',
  POLL_SECONDS: 5, // several people pick at once: check for their changes every 5 s while the app is on screen
  FULL_RELOAD_SECONDS: 300,
  APP_NAME: 'Order CTG',
  VERSION: 'orderctg-v11'
};
