/**
 * ETHICAL HACKING LAB — "Riverside Staff Portal"
 * -----------------------------------------------
 * INTENTIONALLY VULNERABLE. For classroom use only.
 * Do not deploy this on a public server or real network.
 *
 * Setup:
 *   npm install express
 *   node server.js
 *   Visit http://localhost:3000
 */

const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ---- Target account (intentionally weak, unsalted MD5 — see remediation notes) ----
const ADMIN_USER = 'r_admin';
// Plaintext password is "sunshine1" (a common rockyou.txt entry)
const ADMIN_HASH = 'd5c0607301ad5d5c1528962a83992ac8'; // MD5, no salt

const HINT_STYLE = `
        .ui-hint { background: #fff3cd; border: 1px solid #f0ad4e;
                   border-left-width: 5px; color: #463400;
                   margin: 1.25rem 0; padding: 0.9rem 1rem; border-radius: 6px;
                   font-size: 0.95rem; line-height: 1.45; }
        .ui-hint-title { display: block; color: #2f2400; font-weight: 700;
                         margin-bottom: 0.3rem; text-transform: uppercase;
                         letter-spacing: 0.04em; font-size: 0.8rem; }
`;

function hint(text) {
  return `<div class="ui-hint"><span class="ui-hint-title">UI Hint</span>${text}</div>`;
}

// 1. PUBLIC HOMEPAGE
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Riverside Community Portal</title>
      <style>
        body { font-family: Arial, sans-serif; background: #f4f6f8; margin: 0; }
        header { background: #123456; color: white; padding: 1.2rem 2rem; }
        .content { padding: 2rem; max-width: 700px; margin: auto; }
        a { color: #123456; }
${HINT_STYLE}
      </style>
    </head>
    <body>
      <header><h1>Riverside Community Website</h1></header>
      <div class="content">
        <p>Welcome to the Riverside community information site. Browse local news,
        events, and services.</p>
        <p><em>Staff members: please use the internal portal for admin tools.</em></p>
        ${hint('Start with <code>/robots.txt</code>. Hidden paths listed there are often useful in this lab.')}
        <hr>
        <p style="font-size:0.8rem;color:#555;">
          NOTICE: This system is an intentionally vulnerable training target,
          authorized for security testing only by enrolled students of
          [YOUR COURSE NAME] under [YOUR INSTITUTION]. Do not test this system
          unless you have been explicitly authorized to do so.
        </p>
      </div>
      <script src="/js/site.js"></script>
    </body>
    </html>
  `);
});

// 2. robots.txt — HINT #1 (points to a path they "shouldn't" look at)
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
`User-agent: *
Disallow: /staff-portal/
Disallow: /_backup/
`);
});

// 3. Client-side JS — HINT #2 (dev leftover comment referencing a debug endpoint)
app.get('/js/site.js', (req, res) => {
  res.type('application/javascript').send(`
    console.log("Riverside site loaded");
    // DEV NOTE (remove before launch): backup export still live at
    // /_backup/export?mode=debug
  `);
});

// 4. STAFF LOGIN PAGE (linked from robots.txt disallow path)
app.get('/staff-portal', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Staff Portal Login</title>
      <style>
        body { font-family: monospace; background: #0b132b; color: #e0e0e0;
               display: flex; justify-content: center; align-items: center; height: 100vh; margin:0; }
        .card { background: #1c2541; padding: 2.5rem; border-radius: 8px; width: 320px; }
        h2 { text-align: center; margin-top: 0; }
        input { width: 100%; padding: 10px; margin: 8px 0; border-radius: 4px; border: none; box-sizing: border-box; }
        button { width: 100%; padding: 10px; background: #3a506b; color: white; border: none; border-radius: 4px; cursor: pointer; margin-top: 10px; }
        button:hover { background: #5bc0be; }
${HINT_STYLE}
      </style>
    </head>
    <body>
      <div class="card">
        <h2>STAFF LOGIN</h2>
        ${hint('Do not guess the password here. Check <code>/robots.txt</code>, then inspect the JavaScript loaded by the public page.')}
        <form action="/staff-portal/login" method="POST">
          <label>Username</label>
          <input type="text" name="username" required>
          <label>Password</label>
          <input type="password" name="password" required>
          <button type="submit">Sign In</button>
        </form>
      </div>
    </body>
    </html>
  `);
});

// 5. LEAKY BACKUP EXPORT ENDPOINT — HINT #3 (the actual vulnerable leak)
// Returns a base64-encoded "export" containing username + password hash.
// Response header gives the cracking hint.
// 5. BACKUP DASHBOARD LANDING PAGE
app.get('/_backup/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Backup Dashboard</title>
      <style>
        body { font-family: monospace; background: #111827; color: #f8fafc;
               display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }
        .panel { background: #1f2937; border-radius: 8px; padding: 2.5rem; width: min(520px, calc(100vw - 2rem)); box-sizing: border-box; }
        h1 { margin-top: 0; font-size: 1.4rem; }
        code { color: #0f172a; background: #fde68a; padding: 0.1rem 0.25rem; border-radius: 3px; }
${HINT_STYLE}
      </style>
    </head>
    <body>
      <main class="panel">
        <h1>Backup Dashboard</h1>
        <p>Backup tools are restricted to staff maintenance workflows.</p>
        ${hint('The export tool needs a mode. The public JavaScript names the exact debug URL to try next.')}
      </main>
    </body>
    </html>
  `);
});

app.get('/_backup/export', (req, res) => {
  const mode = req.query.mode;
  if (mode !== 'debug') {
    return res.status(403).json({ error: 'mode parameter required' });
  }

  const payload = JSON.stringify({
    account: ADMIN_USER,
    password_hash: ADMIN_HASH,
    hash_algo: 'md5',
    note: 'legacy export format — base64 encoded'
  });
  const encoded = Buffer.from(payload).toString('base64');

  res.setHeader('X-Backup-Notice', 'Legacy accounts use dictionary-based passwords (see rockyou.txt).');
  res.type('text/plain').send(encoded);
});

// 6. LOGIN HANDLER
app.post('/staff-portal/login', (req, res) => {
  const crypto = require('crypto');
  const { username, password } = req.body;
  const hash = crypto.createHash('md5').update(password || '').digest('hex');

  if (username === ADMIN_USER && hash === ADMIN_HASH) {
    return res.send(`
      <style>${HINT_STYLE}</style>
      <div style="font-family: monospace; padding: 3rem; background: #1b4332; color: white; height: 100vh;">
        <h1>[+] ACCESS GRANTED</h1>
        <p>Welcome back, ${ADMIN_USER}.</p>
        ${hint('Dashboard complete. Your report should explain the chain: robots.txt, JavaScript clue, backup export, Base64 decode, MD5 crack.')}
        <p><strong>FLAG:</strong> <code>FLAG{r1v3rs1d3_b4ckup_l34k_2026}</code></p>
      </div>
    `);
  }

  res.status(401).send(`
    <style>${HINT_STYLE}</style>
    <div style="font-family: monospace; padding: 3rem; background: #6a040f; color: white; height: 100vh;">
      <h1>[-] ACCESS DENIED</h1>
      <p>Invalid credentials.</p>
      ${hint('If login fails, decode the backup export again and verify the account name, hash type, and cracked password.')}
      <a href="/staff-portal" style="color:#ffccd5;">Try Again</a>
    </div>
  `);
});

app.listen(PORT, () => {
  console.log(`[+] Lab server running at http://localhost:${PORT}`);
});
