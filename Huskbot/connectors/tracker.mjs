import { sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { canonicalUrl, jsonRequest, postingIdentity, roleKey } from './jobs.mjs';

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else if (quoted || !field) quoted = !quoted;
      else throw Error('Unexpected quote in tracker CSV');
    } else if (!quoted && (char === ',' || char === '\n' || char === '\r')) {
      row.push(field);
      field = '';
      if (char !== ',') {
        rows.push(row);
        row = [];
        if (char === '\r' && text[i + 1] === '\n') i++;
      }
    } else field += char;
  }
  if (quoted) throw Error('Unclosed quote in tracker CSV');
  if (row.length || field) rows.push([...row, field]);
  return rows;
}

const asKey = (value) => String(value ?? '').trim().toLowerCase();

export function trackerIndex(rows) {
  const [headers = [], ...entries] = rows;
  const columns = headers.map(asKey);
  const [company, title, reference, link] = ['company', 'role title', 'job ref', 'apply url'].map((heading) => columns.indexOf(heading));
  if ([company, title, reference, link].includes(-1)) throw Error('Tracker needs Company, Role title, Job ref and Apply URL columns');
  const roles = new Set();
  const refs = new Set();
  const links = new Set();
  const postings = new Set();
  for (const row of entries) {
    if (row[company] && row[title]) roles.add(roleKey(row[company], row[title]));
    if (row[company] && row[reference]) refs.add(roleKey(row[company], row[reference]));
    const url = canonicalUrl(row[link]);
    if (url) links.add(url);
    const posting = postingIdentity(url);
    if (posting) postings.add(posting);
  }
  return { count: entries.filter((row) => row[company] || row[title] || row[link]).length, has: (job) =>
    links.has(job.url) || postings.has(postingIdentity(job.url)) || roles.has(roleKey(job.company, job.title)) || refs.has(roleKey(job.company, job.reference)) };
}

async function trackerToken(credentials, fetcher) {
  const tokenUrl = 'https://oauth2.googleapis.com/token';
  if (credentials.type !== 'service_account' || !credentials.client_email || !credentials.private_key) {
    throw Error('Tracker credential file must contain a Google service account key');
  }
  const base64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const issued = Math.floor(Date.now() / 1000);
  const claim = `${base64({ alg: 'RS256', typ: 'JWT' })}.${base64({
    iss: credentials.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly', aud: tokenUrl, iat: issued, exp: issued + 3600,
  })}`;
  const signature = sign('RSA-SHA256', Buffer.from(claim), credentials.private_key).toString('base64url');
  const token = await jsonRequest(tokenUrl, {
    method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${claim}.${signature}` }),
  }, fetcher);
  if (!token.access_token) throw Error('Google did not return a tracker access token');
  return token.access_token;
}

export async function readTracker(tracker, directory, fetcher = fetch) {
  if (tracker.mode === 'csv') {
    return trackerIndex(parseCsv(await readFile(resolve(directory, tracker.file), 'utf8')));
  }
  const locator = String(tracker.spreadsheet ?? '').trim();
  const id = locator.match(/^([\w-]+)$/)?.[1]
    ?? locator.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)(?:[/?#]|$)/)?.[1];
  if (tracker.mode !== 'sheets' || !id) throw Error('Set tracker.spreadsheet to your existing Google Sheet URL or ID, or select CSV mode');
  const credentials = JSON.parse(await readFile(resolve(directory, tracker.file), 'utf8'));
  const token = await trackerToken(credentials, fetcher);
  const tab = String(tracker.tab ?? 'Applications').replace(/'/g, "''");
  const query = new URLSearchParams({ ranges: `'${tab}'!C:G`, fields: 'sheets(data(rowData(values(formattedValue,hyperlink))))' });
  const sheet = await jsonRequest(`https://sheets.googleapis.com/v4/spreadsheets/${id}?${query}`, {
    headers: { authorization: `Bearer ${token}` },
  }, fetcher);
  const rows = sheet.sheets?.[0]?.data?.[0]?.rowData;
  if (!Array.isArray(rows)) throw Error('Applications tracker range is unavailable');
  return trackerIndex(rows.map((row) => (row.values ?? []).map((cell, index) =>
    index === 4 ? cell.hyperlink ?? cell.formattedValue : cell.formattedValue)));
}
