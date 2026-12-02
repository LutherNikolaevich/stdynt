
const GA_ID = String(import.meta.env.VITE_GA_ID || '').trim();
const STORAGE_KEY = 'stdynt_consent_v1';
const CHOICES = new Set(['granted', 'denied']);

export const analyticsEnabled = Boolean(GA_ID);

const listeners = new Set();
const gtag = function gtag() {
  window.dataLayer.push(arguments);
};
let loaded = false;

export const getChoice = () => {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return CHOICES.has(value) ? value : null;
  } catch {
    return null;
  }
};

const signals = (granted) => ({
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: granted ? 'granted' : 'denied',
  functionality_storage: 'granted',
  security_storage: 'granted'
});

const loadTag = () => {
  if (!GA_ID || loaded) return;
  loaded = true;

  for (const origin of ['https://www.googletagmanager.com', 'https://www.google-analytics.com']) {
    const preconnect = document.createElement('link');
    preconnect.rel = 'preconnect';
    preconnect.href = origin;
    preconnect.crossOrigin = 'anonymous';
    document.head.appendChild(preconnect);
  }

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);

  gtag('js', new Date());
  gtag('config', GA_ID, { allow_google_signals: false });
};

export const initConsent = () => {
  if (!GA_ID) return;
  window.dataLayer = window.dataLayer || [];
  const granted = getChoice() === 'granted';
  gtag('consent', 'default', { ...signals(granted), wait_for_update: 500 });
  if (granted) loadTag();
};

export const setChoice = (choice) => {
  if (!CHOICES.has(choice)) throw new Error(`Unknown consent choice: ${choice}`);
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
  }
  if (GA_ID) {
    gtag('consent', 'update', signals(choice === 'granted'));
    if (choice === 'granted') loadTag();
  }
  listeners.forEach((fn) => fn(choice));
  return choice;
};

export const subscribeChoice = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
