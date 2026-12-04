// Minimal Resend API stand-in for local testing. Records every request.
// Emails containing "reject" get no id (provider did not accept them).
import http from 'node:http';
import fs from 'node:fs';
const LOG = process.argv[2];
let n = 0;
http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const auth = req.headers.authorization || '';
    fs.appendFileSync(LOG, JSON.stringify({ path: req.url, auth: auth.slice(0, 10), body: JSON.parse(body || 'null') }) + '\n');
    res.setHeader('Content-Type', 'application/json');
    if (!auth.startsWith('Bearer re_')) { res.statusCode = 401; return res.end(JSON.stringify({ name: 'validation_error', message: 'API key is invalid' })); }
    const p = JSON.parse(body);
    if (req.url === '/emails') return res.end(JSON.stringify({ id: `mock-${++n}` }));
    if (req.url === '/emails/batch') return res.end(JSON.stringify({ data: p.map((m) => (m.to[0].includes('reject') ? {} : { id: `mock-${++n}` })) }));
    res.statusCode = 404; res.end('{}');
  });
}).listen(4010, '127.0.0.1', () => console.log('mock resend on 4010'));
