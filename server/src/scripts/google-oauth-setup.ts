import http from 'http';
import https from 'https';
import readline from 'readline';
import dotenv from 'dotenv';
import path from 'path';

// Load existing environment variables if present
dotenv.config({ path: path.join(__dirname, '../../.env') });

const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.email',
];

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function httpsPost(urlStr: string, bodyParams: Record<string, string>): Promise<any> {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const postData = new URLSearchParams(bodyParams).toString();

    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData).toString(),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (res.statusCode && res.statusCode >= 400) {
              return reject(new Error(parsed.error_description || parsed.error || `HTTP ${res.statusCode}`));
            }
            resolve(parsed);
          } catch {
            reject(new Error(`Failed to parse response: ${data}`));
          }
        });
      },
    );

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function main() {
  console.log('===============================================================');
  console.log('   VASTRON Google Drive OAuth 2.0 Setup Utility               ');
  console.log('===============================================================\n');

  let clientId = process.env['GOOGLE_OAUTH_CLIENT_ID'];
  let clientSecret = process.env['GOOGLE_OAUTH_CLIENT_SECRET'];

  if (!clientId) {
    clientId = await prompt('Enter your Google OAuth Client ID: ');
  } else {
    console.log(`Using GOOGLE_OAUTH_CLIENT_ID from environment: ${clientId.substring(0, 15)}...`);
  }

  if (!clientSecret) {
    clientSecret = await prompt('Enter your Google OAuth Client Secret: ');
  } else {
    console.log('Using GOOGLE_OAUTH_CLIENT_SECRET from environment (hidden)');
  }

  if (!clientId || !clientSecret) {
    console.error('❌ Error: Both Client ID and Client Secret are required.');
    process.exit(1);
  }

  const redirectUri = 'http://localhost:5000/oauth2callback';

  const authUrl =
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: SCOPES.join(' '),
      access_type: 'offline',
      prompt: 'consent',
    }).toString();

  console.log('\n---------------------------------------------------------------');
  console.log('Step 1: Open the following URL in your web browser:');
  console.log('---------------------------------------------------------------');
  console.log(authUrl);
  console.log('---------------------------------------------------------------\n');
  console.log('Step 2: Sign in with your personal Gmail account and click "Allow".');
  console.log('Waiting for Google authorization callback on http://localhost:5000/oauth2callback ...\n');

  // Start temporary local HTTP server to capture the code
  const server = http.createServer(async (req, res) => {
    if (!req.url?.startsWith('/oauth2callback')) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const reqUrl = new URL(req.url, 'http://localhost:5000');
    const code = reqUrl.searchParams.get('code');
    const error = reqUrl.searchParams.get('error');

    if (error) {
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<h2>Authorization Failed</h2><p>Error: ${error}</p>`);
      console.error(`\n❌ Authorization failed: ${error}`);
      server.close();
      process.exit(1);
      return;
    }

    if (!code) {
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h2>Missing code parameter</h2>');
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
      <div style="font-family:sans-serif; text-align:center; padding:40px;">
        <h2 style="color:#10b981;">Google Drive Authorization Successful!</h2>
        <p>You may now close this browser tab and return to the terminal.</p>
      </div>
    `);

    server.close();

    console.log('✅ Authorization code received from Google. Exchanging for refresh token...\n');

    try {
      const tokenData = await httpsPost('https://oauth2.googleapis.com/token', {
        client_id: clientId!,
        client_secret: clientSecret!,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      });

      const refreshToken = tokenData.refresh_token;

      if (!refreshToken) {
        console.warn('⚠️ Warning: No refresh token returned by Google.');
        console.warn('This usually occurs if consent was already granted previously.');
        console.warn('To force Google to issue a new refresh token, visit:');
        console.warn('https://myaccount.google.com/permissions and revoke access to this app, then re-run this script.\n');
        process.exit(1);
      }

      console.log('===============================================================');
      console.log('   🎉 REFRESH TOKEN GENERATED SUCCESSFULLY!                   ');
      console.log('===============================================================\n');
      console.log('Add the following variables to your Render Environment & server/.env:\n');
      console.log(`GOOGLE_DRIVE_AUTH_MODE=oauth`);
      console.log(`GOOGLE_OAUTH_CLIENT_ID=${clientId}`);
      console.log(`GOOGLE_OAUTH_CLIENT_SECRET=${clientSecret}`);
      console.log(`GOOGLE_REFRESH_TOKEN=${refreshToken}`);
      console.log(`GOOGLE_DRIVE_FOLDER_ID=`);
      console.log('\n(Leave GOOGLE_DRIVE_FOLDER_ID blank to store files in a root "VASTRON" folder in your Drive,');
      console.log('or set it to a specific folder ID if you prefer a designated parent folder).\n');
      console.log('===============================================================');
      process.exit(0);
    } catch (err: any) {
      console.error('❌ Token exchange failed:', err.message);
      process.exit(1);
    }
  });

  server.listen(5000, () => {
    // Listening
  });

  server.on('error', async (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn('⚠️ Port 5000 is currently occupied (backend server may be running).');
      console.log('Manual mode fallback:');
      const pastedCode = await prompt('After clicking "Allow" in browser, paste the authorization code from the URL: ');
      if (!pastedCode) {
        console.error('No code provided.');
        process.exit(1);
      }
      try {
        const tokenData = await httpsPost('https://oauth2.googleapis.com/token', {
          client_id: clientId!,
          client_secret: clientSecret!,
          code: pastedCode,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        });
        console.log('\n✅ Refresh Token:', tokenData.refresh_token);
        process.exit(0);
      } catch (e: any) {
        console.error('❌ Failed:', e.message);
        process.exit(1);
      }
    } else {
      console.error('Server error:', err);
    }
  });
}

main().catch(console.error);

