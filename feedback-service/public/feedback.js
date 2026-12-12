/* =========================
   Feedback Form
   ========================= */

/* Turnstile does not allow its script to be copied or served from anywhere else. */
const TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

const form = document.querySelector('form');
const message = document.querySelector('#message');
const button = document.querySelector('button');
const status = document.querySelector('#status');

const NOT_SENT = 'Not sent. Please try again.';
const MAYBE_SENT = 'It may have been sent. Submitting again could send it twice.';

/* Stays the same across retries, so a repeated message is easy to spot. */
let id = crypto.randomUUID();

/* Turnstile is only downloaded when someone first submits. */
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_URL;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error('Turnstile did not load'));
    };
    document.head.append(script);
  });
}

/* Runs the check and returns its single-use token. */
async function getToken() {
  await loadTurnstile();
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('Turnstile check failed'));
    window.turnstile.render('#check', {
      sitekey: form.dataset.sitekey,
      action: 'feedback',
      appearance: 'interaction-only',
      retry: 'never',
      'response-field': false,
      callback: resolve,
      'error-callback': fail,
      'timeout-callback': fail,
      'expired-callback': fail
    });
  });
}

async function send() {
  const token = await getToken();
  try {
    const response = await fetch('/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: form.elements.type.value, message: message.value, id, token }),
      signal: AbortSignal.timeout(30000)
    });
    if (response.status === 201) return 'Thanks, your message was sent.';
    if (response.status === 504) return MAYBE_SENT;
    if (response.status === 429) return 'Not sent. Wait a minute, then try again.';
    return NOT_SENT;
  } catch {
    /* No answer came back, so the message might have arrived. */
    return MAYBE_SENT;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = 'Sending…';

  try {
    status.textContent = await send();
    if (status.textContent.startsWith('Thanks')) {
      message.value = '';
      id = crypto.randomUUID();
    }
  } catch {
    status.textContent = NOT_SENT;
  }

  /* Clears the used check, ready for the next attempt. */
  window.turnstile?.remove('#check');
  button.disabled = false;
});
