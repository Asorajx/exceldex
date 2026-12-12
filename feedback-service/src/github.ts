/* =========================
   GitHub
   ========================= */

export interface GitHubSettings {
  GITHUB_APP_ID: string;
  GITHUB_INSTALLATION_ID: string;
  GITHUB_APP_PRIVATE_KEY: string;
  GITHUB_OWNER: string;
  GITHUB_REPO: string;
}

/* "unknown" means GitHub may or may not have created the issue. */
export type Outcome = 'sent' | 'failed' | 'unknown';

const API = 'https://api.github.com';
const TIMEOUT_MS = 8000;

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const encodeJson = (value: object) => base64Url(new TextEncoder().encode(JSON.stringify(value)));

/* A short-lived signed note that proves the request comes from the GitHub App. */
async function appToken(settings: GitHubSettings): Promise<string> {
  /* The key must be in PKCS#8 form ("BEGIN PRIVATE KEY"). */
  const pem = settings.GITHUB_APP_PRIVATE_KEY.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  /* Backdated by a minute in case the clocks differ. */
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encodeJson({ alg: 'RS256', typ: 'JWT' })}.${encodeJson({
    iat: now - 60,
    exp: now + 540,
    iss: settings.GITHUB_APP_ID
  })}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${base64Url(new Uint8Array(signature))}`;
}

function post(fetcher: typeof fetch, url: string, token: string, body: object): Promise<Response> {
  return fetcher(url, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'exceldex-feedback',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
}

export async function createIssue(
  settings: GitHubSettings,
  issue: { title: string; body: string },
  fetcher: typeof fetch
): Promise<Outcome> {
  /* The pass is limited to one repository and to issues, whatever else the app is allowed to do. */
  const access = await post(
    fetcher,
    `${API}/app/installations/${encodeURIComponent(settings.GITHUB_INSTALLATION_ID)}/access_tokens`,
    await appToken(settings),
    { repositories: [settings.GITHUB_REPO], permissions: { issues: 'write' } }
  );
  if (access.status !== 201) return 'failed';
  const { token, repositories } = (await access.json()) as { token?: string; repositories?: { private?: boolean }[] };

  /* Never post feedback into a public repository. */
  if (!token || repositories?.length !== 1 || repositories[0].private !== true) return 'failed';

  const path = `${encodeURIComponent(settings.GITHUB_OWNER)}/${encodeURIComponent(settings.GITHUB_REPO)}`;
  try {
    const created = await post(fetcher, `${API}/repos/${path}/issues`, token, issue);
    if (created.status === 201) return 'sent';
    return created.status >= 500 ? 'unknown' : 'failed';
  } catch {
    return 'unknown';
  }
}
