import https from 'https';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

interface GoogleDriveTokenCache {
  accessToken: string;
  expiresAt: number;
}

let tokenCache: GoogleDriveTokenCache | null = null;
const folderIdCache = new Map<string, string>(); // Path key -> Drive folder ID

export type GoogleAuthMode = 'oauth' | 'service_account';

export interface DriveUploadResult {
  fileId: string;
  fileName: string;
  mimeType: string;
  size: number;
  webViewLink?: string;
  isDriveStorage: boolean;
  localPath?: string;
}

export class GoogleDriveService {
  // OAuth 2.0 Credentials (Personal Gmail / Google One)
  private get oauthClientId(): string | undefined {
    return process.env['GOOGLE_OAUTH_CLIENT_ID'];
  }

  private get oauthClientSecret(): string | undefined {
    return process.env['GOOGLE_OAUTH_CLIENT_SECRET'];
  }

  private get oauthRefreshToken(): string | undefined {
    return process.env['GOOGLE_REFRESH_TOKEN'];
  }

  // Service Account Credentials (Legacy / Workspace Shared Drive)
  private get clientEmail(): string | undefined {
    return (
      process.env['GOOGLE_DRIVE_CLIENT_EMAIL'] ||
      process.env['GOOGLE_SERVICE_ACCOUNT_EMAIL'] ||
      process.env['GOOGLE_CLIENT_EMAIL']
    );
  }

  private get privateKey(): string | undefined {
    const rawKey =
      process.env['GOOGLE_DRIVE_PRIVATE_KEY'] ||
      process.env['GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY'] ||
      process.env['GOOGLE_PRIVATE_KEY'];
    return rawKey ? rawKey.replace(/\\n/g, '\n') : undefined;
  }

  private get rootFolderId(): string | undefined {
    return (
      process.env['GOOGLE_DRIVE_FOLDER_ID'] ||
      process.env['GOOGLE_FOLDER_ID']
    );
  }

  /**
   * Identifies the active authentication mode: 'oauth' or 'service_account'.
   * Defaults to 'oauth' when GOOGLE_REFRESH_TOKEN is present or GOOGLE_DRIVE_AUTH_MODE=oauth.
   */
  public get authMode(): GoogleAuthMode {
    const mode = process.env['GOOGLE_DRIVE_AUTH_MODE']?.toLowerCase();
    if (mode === 'oauth' || mode === 'service_account') {
      return mode;
    }
    if (this.oauthRefreshToken && this.oauthClientId) {
      return 'oauth';
    }
    return 'service_account';
  }

  public isConfigured(): boolean {
    if (this.authMode === 'oauth') {
      return Boolean(this.oauthClientId && this.oauthClientSecret && this.oauthRefreshToken);
    }
    return Boolean(this.clientEmail && this.privateKey);
  }

  public async testConnection(): Promise<{
    configured: boolean;
    authMode: GoogleAuthMode;
    authSuccess: boolean;
    uploadCapable: boolean;
    rootFolderReachable: boolean;
    serviceEmail?: string;
    accountEmail?: string;
    rootFolderId?: string;
    error?: string;
  }> {
    if (!this.isConfigured()) {
      return {
        configured: false,
        authMode: this.authMode,
        authSuccess: false,
        uploadCapable: false,
        rootFolderReachable: false,
        error:
          this.authMode === 'oauth'
            ? 'Google OAuth 2.0 credentials not fully configured (GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN).'
            : 'Google Drive service account credentials are not configured in environment variables.',
      };
    }

    try {
      const token = await this.getAccessToken();
      let accountEmail: string | undefined = undefined;

      if (this.authMode === 'oauth') {
        try {
          const about = await this.makeHttpsRequest<{ user?: { emailAddress?: string } }>(
            'www.googleapis.com',
            '/drive/v3/about?fields=user(emailAddress)&supportsAllDrives=true',
            'GET',
            { Authorization: `Bearer ${token}` },
          );
          accountEmail = about.user?.emailAddress || 'Connected via Google OAuth 2.0';
        } catch {
          accountEmail = 'Connected via Google OAuth 2.0';
        }
      } else {
        accountEmail = this.clientEmail;
      }

      let rootReachable = false;
      const rootId = this.rootFolderId;

      if (rootId) {
        rootReachable = await this.isFolderAccessible(rootId, token);
      } else {
        rootReachable = true; // User's personal Drive root
      }

      // 3. Perform an actual multipart byte-upload capability test (0-byte metadata probes bypass quota checks)
      let uploadCapable = false;
      let uploadError: string | undefined = undefined;

      try {
        const probeTarget = rootId ? [rootId] : ['root'];
        const boundary = '-------vastronProbeBoundary';
        const delimiter = `\r\n--${boundary}\r\n`;
        const closeDelimiter = `\r\n--${boundary}--`;
        const probeMeta = `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({
          name: '.vastron_connection_probe.tmp',
          mimeType: 'text/plain',
          parents: probeTarget,
        })}`;
        const probeMedia = `${delimiter}Content-Type: text/plain\r\nContent-Transfer-Encoding: binary\r\n\r\nvastron-probe`;
        const probeBody = Buffer.concat([
          Buffer.from(probeMeta, 'utf8'),
          Buffer.from(probeMedia, 'utf8'),
          Buffer.from(closeDelimiter, 'utf8'),
        ]);

        const probeRes = await this.makeHttpsRequest<{ id: string }>(
          'www.googleapis.com',
          '/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true',
          'POST',
          {
            Authorization: `Bearer ${token}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
            'Content-Length': probeBody.length.toString(),
          },
          probeBody,
        );

        if (probeRes?.id) {
          uploadCapable = true;
          // Delete probe file immediately
          await this.makeHttpsRequest<unknown>(
            'www.googleapis.com',
            `/drive/v3/files/${probeRes.id}?supportsAllDrives=true`,
            'DELETE',
            { Authorization: `Bearer ${token}` },
          ).catch(() => {});
        }
      } catch (probeErr: any) {
        uploadCapable = false;
        uploadError = probeErr.message || 'Drive write permission check failed';
      }

      return {
        configured: true,
        authMode: this.authMode,
        authSuccess: true,
        uploadCapable,
        rootFolderReachable: rootReachable,
        serviceEmail: this.authMode === 'service_account' ? this.clientEmail : undefined,
        accountEmail,
        rootFolderId: rootId,
        error: uploadError,
      };
    } catch (err: any) {
      return {
        configured: true,
        authMode: this.authMode,
        authSuccess: false,
        uploadCapable: false,
        rootFolderReachable: false,
        serviceEmail: this.authMode === 'service_account' ? this.clientEmail : undefined,
        rootFolderId: this.rootFolderId,
        error: err.message || 'Authentication error with Google Drive',
      };
    }
  }

  /**
   * Retrieves an active access token using the configured auth mode.
   */
  public async getAccessToken(): Promise<string> {
    if (tokenCache && tokenCache.expiresAt > Date.now() + 60000) {
      return tokenCache.accessToken;
    }

    if (this.authMode === 'oauth') {
      return this.getAccessTokenViaOAuth();
    }
    return this.getAccessTokenViaServiceAccount();
  }

  /**
   * Automatically refreshes access token using Google OAuth 2.0 refresh token.
   */
  private async getAccessTokenViaOAuth(): Promise<string> {
    const clientId = this.oauthClientId;
    const clientSecret = this.oauthClientSecret;
    const refreshToken = this.oauthRefreshToken;

    if (!clientId || !clientSecret || !refreshToken) {
      throw new Error(
        'Google OAuth credentials not configured (GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN).',
      );
    }

    const postData = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }).toString();

    try {
      const response = await this.makeHttpsRequest<{
        access_token: string;
        expires_in: number;
        scope?: string;
        token_type?: string;
      }>(
        'oauth2.googleapis.com',
        '/token',
        'POST',
        {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData).toString(),
        },
        postData,
      );

      if (!response.access_token) {
        throw new Error('OAuth token endpoint did not return an access_token.');
      }

      tokenCache = {
        accessToken: response.access_token,
        expiresAt: Date.now() + (response.expires_in || 3600) * 1000,
      };

      return tokenCache.accessToken;
    } catch (err: any) {
      const errMsg = String(err?.message || err);
      if (errMsg.includes('invalid_grant')) {
        console.error(
          '❌ [GoogleDriveService] Google OAuth refresh token is invalid or expired (invalid_grant). Please generate a new refresh token using google-oauth-setup.',
        );
        throw new Error(
          'Google OAuth refresh token expired or was revoked (invalid_grant). Please re-run authorization to generate a new refresh token.',
        );
      }
      console.error('❌ [GoogleDriveService] OAuth token refresh failed:', errMsg.replace(/client_secret=[^&]+/g, 'client_secret=***'));
      throw new Error(`Google OAuth token refresh failed: ${errMsg}`);
    }
  }

  /**
   * Generates a signed Google OAuth2 service account token using RS256.
   */
  private async getAccessTokenViaServiceAccount(): Promise<string> {
    const email = this.clientEmail;
    const key = this.privateKey;
    if (!email || !key) {
      throw new Error('Google Drive service account credentials are not configured.');
    }

    const now = Math.floor(Date.now() / 1000);
    const header = { alg: 'RS256', typ: 'JWT' };
    const claimSet = {
      iss: email,
      scope: 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    };

    const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
    const encodedClaimSet = Buffer.from(JSON.stringify(claimSet)).toString('base64url');
    const signatureInput = `${encodedHeader}.${encodedClaimSet}`;

    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signatureInput);
    const signature = signer.sign(key, 'base64url');
    const jwtAssertion = `${signatureInput}.${signature}`;

    const postData = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwtAssertion,
    }).toString();

    const response = await this.makeHttpsRequest<{
      access_token: string;
      expires_in: number;
    }>('oauth2.googleapis.com', '/token', 'POST', {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(postData).toString(),
    }, postData);

    tokenCache = {
      accessToken: response.access_token,
      expiresAt: Date.now() + response.expires_in * 1000,
    };

    return tokenCache.accessToken;
  }

  /**
   * Checks whether a specific folder ID is accessible by the service account.
   */
  private async isFolderAccessible(folderId: string, token: string): Promise<boolean> {
    try {
      const res = await this.makeHttpsRequest<{ id: string }>(
        'www.googleapis.com',
        `/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,name,trashed&supportsAllDrives=true`,
        'GET',
        { Authorization: `Bearer ${token}` },
      );
      return Boolean(res && res.id);
    } catch {
      return false;
    }
  }

  /**
   * Find or create folder in Google Drive.
   */
  private async getOrCreateFolder(folderName: string, parentId?: string): Promise<string> {
    const cacheKey = `${parentId || 'root'}/${folderName}`;
    if (folderIdCache.has(cacheKey)) {
      return folderIdCache.get(cacheKey)!;
    }

    const token = await this.getAccessToken();

    // Query for existing folder
    let q = `mimeType = 'application/vnd.google-apps.folder' and name = '${folderName.replace(/'/g, "\\'")}' and trashed = false`;
    if (parentId) {
      q += ` and '${parentId}' in parents`;
    } else {
      q += ` and 'root' in parents`;
    }

    const queryUrl = `/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`;
    const searchRes = await this.makeHttpsRequest<{ files: Array<{ id: string; name: string }> }>(
      'www.googleapis.com',
      queryUrl,
      'GET',
      { Authorization: `Bearer ${token}` },
    );

    if (searchRes.files && searchRes.files.length > 0 && searchRes.files[0]?.id) {
      const existingId = searchRes.files[0].id;
      folderIdCache.set(cacheKey, existingId);
      return existingId;
    }

    // Create folder
    const body: Record<string, unknown> = {
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    };
    if (parentId) {
      body['parents'] = [parentId];
    }

    const postData = JSON.stringify(body);
    const createRes = await this.makeHttpsRequest<{ id: string }>(
      'www.googleapis.com',
      '/drive/v3/files?supportsAllDrives=true',
      'POST',
      {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData).toString(),
      },
      postData,
    );

    folderIdCache.set(cacheKey, createRes.id);
    return createRes.id;
  }

  /**
   * Checks if a file with the given name already exists in a specific Drive folder.
   * Used for duplicate prevention during upload and migration.
   */
  public async findDriveFileInFolder(fileName: string, parentFolderId: string): Promise<string | null> {
    if (!this.isConfigured()) return null;
    try {
      const token = await this.getAccessToken();
      const q = `name = '${fileName.replace(/'/g, "\\'")}' and '${parentFolderId}' in parents and trashed = false`;
      const queryUrl = `/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`;
      const searchRes = await this.makeHttpsRequest<{ files: Array<{ id: string; name: string }> }>(
        'www.googleapis.com',
        queryUrl,
        'GET',
        { Authorization: `Bearer ${token}` },
      );
      if (searchRes.files && searchRes.files.length > 0 && searchRes.files[0]?.id) {
        return searchRes.files[0].id;
      }
    } catch {
      return null;
    }
    return null;
  }

  /**
   * Finds an existing file in Google Drive by its VASTRON invoice ID and verifies checksum.
   * Completely immune to duplicate filename issues.
   */
  public async findDriveFileByInvoice(params: {
    invoiceId: string;
    factoryId?: string;
    fileSize?: number;
    sha256?: string;
  }): Promise<{ fileId: string; webViewLink?: string } | null> {
    if (!this.isConfigured()) return null;
    try {
      const token = await this.getAccessToken();
      const q = `appProperties has { key='vastronInvoiceId' and value='${params.invoiceId}' } and trashed = false`;
      const queryUrl = `/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,size,appProperties,webViewLink)&supportsAllDrives=true&includeItemsFromAllDrives=true`;
      const searchRes = await this.makeHttpsRequest<{
        files: Array<{
          id: string;
          name: string;
          size?: string;
          appProperties?: Record<string, string>;
          webViewLink?: string;
        }>;
      }>('www.googleapis.com', queryUrl, 'GET', { Authorization: `Bearer ${token}` });

      if (searchRes.files && searchRes.files.length > 0) {
        for (const file of searchRes.files) {
          const appProps = file.appProperties || {};
          if (params.factoryId && appProps['factoryId'] && appProps['factoryId'] !== params.factoryId) {
            continue;
          }
          if (params.sha256 && appProps['sha256'] && appProps['sha256'] !== params.sha256) {
            continue;
          }
          if (params.fileSize && appProps['fileSize'] && Number(appProps['fileSize']) !== params.fileSize) {
            continue;
          }
          return { fileId: file.id, webViewLink: file.webViewLink };
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  /**
   * Builds the folder path: VASTRON / {FactoryName} / Sales_Purchase / {Category} / {Year} / {Month}
   */
  public async ensureHierarchy(
    factoryName: string,
    category: string,
    date: Date = new Date(),
  ): Promise<string | undefined> {
    if (!this.isConfigured()) return undefined;

    try {
      const token = await this.getAccessToken();
      const sanitizedFactory = factoryName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Default_Factory';
      const year = date.getFullYear().toString();
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
      ];
      const month = monthNames[date.getMonth()] || 'General';

      let currentParentId: string | undefined = undefined;
      const configuredRoot = this.rootFolderId;

      if (configuredRoot) {
        const isAccessible = await this.isFolderAccessible(configuredRoot, token);
        if (isAccessible) {
          currentParentId = configuredRoot;
        } else {
          console.warn(
            `⚠️ [GoogleDriveService] Configured GOOGLE_DRIVE_FOLDER_ID (${configuredRoot}) is NOT accessible. Creating hierarchy directly under Google Drive root.`,
          );
        }
      }

      // 1. Root VASTRON folder
      const vastronFolderId = await this.getOrCreateFolder('VASTRON', currentParentId);
      // 2. Factory folder
      const factoryFolderId = await this.getOrCreateFolder(sanitizedFactory, vastronFolderId);
      // 3. Sales_Purchase folder
      const spFolderId = await this.getOrCreateFolder('Sales_Purchase', factoryFolderId);
      // 4. Category folder (e.g. Purchase_Bills, Sales_Bills, Payments)
      const categoryFolderId = await this.getOrCreateFolder(category, spFolderId);
      // 5. Year folder
      const yearFolderId = await this.getOrCreateFolder(year, categoryFolderId);
      // 6. Month folder
      const monthFolderId = await this.getOrCreateFolder(month, yearFolderId);

      return monthFolderId;
    } catch (err) {
      console.warn('⚠️ [GoogleDriveService] Failed to create folder hierarchy in Drive:', err);
      return undefined;
    }
  }

  /**
   * Discovers existing uploads directories across different cwd / execution contexts.
   */
  public getUploadsSearchRoots(): string[] {
    const candidates = [
      path.resolve(process.cwd(), 'server', 'uploads'),
      path.resolve(process.cwd(), 'uploads'),
      path.resolve(__dirname, '../../../uploads'),
      path.resolve(__dirname, '../../uploads'),
      path.resolve(__dirname, '../../../../uploads'),
    ];
    return Array.from(new Set(candidates)).filter((d) => fs.existsSync(d));
  }

  /**
   * Chooses the active directory to store local file copies.
   */
  public getUploadsBaseDir(): string {
    if (process.env.VERCEL) {
      return '/tmp/uploads';
    }
    const serverUploads = path.resolve(process.cwd(), 'server', 'uploads');
    if (fs.existsSync(serverUploads)) return serverUploads;

    const rootUploads = path.resolve(process.cwd(), 'uploads');
    if (fs.existsSync(rootUploads)) return rootUploads;

    // If cwd is already the server folder
    if (path.basename(process.cwd()) === 'server') {
      return rootUploads;
    }
    // Default to server/uploads
    return serverUploads;
  }

  /**
   * Helper to derive MIME type from file extension.
   */
  public getMimeTypeFromExt(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    switch (ext) {
      case '.pdf':
        return 'application/pdf';
      case '.png':
        return 'image/png';
      case '.webp':
        return 'image/webp';
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';
      default:
        return 'application/octet-stream';
    }
  }

  /**
   * Upload file to Google Drive or fallback to local directory.
   */
  public async uploadFile(params: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    factoryName: string;
    category: string;
    date?: Date;
    invoiceId?: string;
    factoryId?: string;
  }): Promise<DriveUploadResult> {
    const { buffer, fileName, mimeType, factoryName, category, date = new Date(), invoiceId, factoryId } = params;

    // Prepare local backup copy path regardless
    const sanitizedFactory = factoryName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'default_factory';
    const year = date.getFullYear().toString();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const baseUploads = this.getUploadsBaseDir();
    const localDir = path.join(
      baseUploads,
      'factories',
      sanitizedFactory,
      'Sales_Purchase',
      category,
      year,
      month,
    );
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    const uniquePrefix = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const safeName = `${uniquePrefix}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const localFilePath = path.join(localDir, safeName);
    fs.writeFileSync(localFilePath, buffer);

    if (this.isConfigured()) {
      try {
        const token = await this.getAccessToken();
        const parentFolderId = await this.ensureHierarchy(factoryName, category, date);

        const boundary = '-------314159265358979323846';
        const delimiter = `\r\n--${boundary}\r\n`;
        const closeDelimiter = `\r\n--${boundary}--`;

        const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
        const metadata: Record<string, unknown> = {
          name: fileName,
          mimeType,
          appProperties: {
            vastronInvoiceId: invoiceId || '',
            factoryId: factoryId || '',
            originalName: fileName,
            fileSize: buffer.length.toString(),
            sha256,
            category,
          },
        };
        if (parentFolderId) {
          metadata['parents'] = [parentFolderId];
        }

        const metadataPart = `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
          metadata,
        )}`;
        const mediaHeader = `${delimiter}Content-Type: ${mimeType}\r\nContent-Transfer-Encoding: binary\r\n\r\n`;

        const multipartBody = Buffer.concat([
          Buffer.from(metadataPart, 'utf8'),
          Buffer.from(mediaHeader, 'utf8'),
          buffer,
          Buffer.from(closeDelimiter, 'utf8'),
        ]);

        const uploadRes = await this.makeHttpsRequest<{
          id: string;
          name: string;
          mimeType: string;
          size?: string;
          webViewLink?: string;
        }>(
          'www.googleapis.com',
          '/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink&supportsAllDrives=true',
          'POST',
          {
            Authorization: `Bearer ${token}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
            'Content-Length': multipartBody.length.toString(),
          },
          multipartBody,
        );

        console.log(
          `✅ [GoogleDriveService] File "${fileName}" uploaded to Google Drive. ID: ${uploadRes.id}`,
        );

        return {
          fileId: uploadRes.id,
          fileName: uploadRes.name || fileName,
          mimeType: uploadRes.mimeType || mimeType,
          size: buffer.length,
          webViewLink: uploadRes.webViewLink,
          isDriveStorage: true,
          localPath: localFilePath,
        };
      } catch (driveErr: any) {
        const errMsg = String(driveErr?.message || driveErr);
        const sanitizedErr = errMsg
          .replace(/client_secret=[^&]+/g, 'client_secret=***')
          .replace(/Bearer\s+[A-Za-z0-9._-]+/g, 'Bearer ***');
        console.warn(`⚠️ [GoogleDriveService] Cloud upload failed: ${sanitizedErr}. File safely preserved in Local Backup.`);
      }
    }

    return {
      fileId: `local_${safeName}`,
      fileName,
      mimeType,
      size: buffer.length,
      isDriveStorage: false,
      localPath: localFilePath,
    };
  }

  /**
   * Download / Stream file buffer from Google Drive or local storage.
   */
  public async getFileStreamOrBuffer(
    fileId: string,
    localPath?: string,
  ): Promise<{ buffer: Buffer; mimeType: string; fileName: string }> {
    // 1. If local path was provided, check if it exists directly or under any search root
    if (localPath) {
      if (fs.existsSync(localPath)) {
        const buffer = fs.readFileSync(localPath);
        return {
          buffer,
          mimeType: this.getMimeTypeFromExt(localPath),
          fileName: path.basename(localPath),
        };
      }
      // In case localPath was stored with an absolute path from a different working directory
      const baseName = path.basename(localPath);
      const found = this.findLocalFile(baseName);
      if (found && fs.existsSync(found)) {
        const buffer = fs.readFileSync(found);
        return {
          buffer,
          mimeType: this.getMimeTypeFromExt(found),
          fileName: path.basename(found),
        };
      }
    }

    // 2. If explicitly marked local or starts with local_
    if (fileId.startsWith('local_')) {
      const found = this.findLocalFile(fileId);
      if (found && fs.existsSync(found)) {
        const buffer = fs.readFileSync(found);
        return {
          buffer,
          mimeType: this.getMimeTypeFromExt(found),
          fileName: path.basename(found),
        };
      }
    }

    // 3. If configured and not a local ID, attempt Google Drive download
    if (this.isConfigured() && !fileId.startsWith('local_')) {
      try {
        const token = await this.getAccessToken();
        const meta = await this.makeHttpsRequest<{ mimeType: string; name: string }>(
          'www.googleapis.com',
          `/drive/v3/files/${fileId}?fields=mimeType,name&supportsAllDrives=true`,
          'GET',
          { Authorization: `Bearer ${token}` },
        );

        const buffer = await this.downloadBinaryFile(fileId, token);
        return {
          buffer,
          mimeType: meta.mimeType || 'application/octet-stream',
          fileName: meta.name || 'document',
        };
      } catch (driveErr) {
        console.warn(`⚠️ [GoogleDriveService] Drive download failed for ${fileId}, checking local fallback:`, driveErr);
        const resolvedPath = localPath || this.findLocalFile(fileId);
        if (resolvedPath && fs.existsSync(resolvedPath)) {
          const buffer = fs.readFileSync(resolvedPath);
          return {
            buffer,
            mimeType: this.getMimeTypeFromExt(resolvedPath),
            fileName: path.basename(resolvedPath),
          };
        }
      }
    }

    // 4. Final attempt: search local filesystem by fileId
    const lastAttempt = this.findLocalFile(fileId);
    if (lastAttempt && fs.existsSync(lastAttempt)) {
      const buffer = fs.readFileSync(lastAttempt);
      return {
        buffer,
        mimeType: this.getMimeTypeFromExt(lastAttempt),
        fileName: path.basename(lastAttempt),
      };
    }

    throw new Error('File not found or storage provider unavailable.');
  }

  /**
   * Delete file from Google Drive or local storage.
   */
  public async deleteFile(fileId: string, localPath?: string): Promise<boolean> {
    if (fileId.startsWith('local_') || localPath) {
      const target = localPath || this.findLocalFile(fileId);
      if (target && fs.existsSync(target)) {
        fs.unlinkSync(target);
        return true;
      }
    }

    if (this.isConfigured() && !fileId.startsWith('local_')) {
      try {
        const token = await this.getAccessToken();
        await this.makeHttpsRequest<unknown>(
          'www.googleapis.com',
          `/drive/v3/files/${fileId}?supportsAllDrives=true`,
          'DELETE',
          { Authorization: `Bearer ${token}` },
        );
        return true;
      } catch (err) {
        console.warn('⚠️ [GoogleDriveService] Error deleting file from Drive:', err);
      }
    }

    return false;
  }

  private findLocalFile(fileId: string): string | null {
    const cleanId = fileId.replace(/^local_/, '');
    const roots = this.getUploadsSearchRoots();
    for (const root of roots) {
      const found = this.searchRecursive(root, cleanId);
      if (found) return found;
    }
    return null;
  }

  private searchRecursive(dir: string, targetName: string): string | null {
    if (!fs.existsSync(dir)) return null;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const found = this.searchRecursive(fullPath, targetName);
        if (found) return found;
      } else if (entry.name === targetName || entry.name.endsWith(targetName)) {
        return fullPath;
      }
    }
    return null;
  }

  private downloadBinaryFile(fileId: string, token: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: 'www.googleapis.com',
          path: `/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`,
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        },
        (res) => {
          if (res.statusCode && res.statusCode >= 400) {
            return reject(new Error(`Google Drive API error: ${res.statusCode}`));
          }
          const chunks: Buffer[] = [];
          res.on('data', (d) => chunks.push(Buffer.from(d)));
          res.on('end', () => resolve(Buffer.concat(chunks)));
        },
      );
      req.on('error', reject);
      req.end();
    });
  }

  private makeHttpsRequest<T>(
    hostname: string,
    pathUrl: string,
    method: 'GET' | 'POST' | 'DELETE' | 'PATCH',
    headers: Record<string, string>,
    body?: string | Buffer,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname,
          path: pathUrl,
          method,
          headers,
        },
        (res) => {
          let responseBody = '';
          res.on('data', (chunk) => {
            responseBody += chunk;
          });
          res.on('end', () => {
            if (res.statusCode && res.statusCode >= 400) {
              return reject(new Error(`HTTPS ${res.statusCode}: ${responseBody}`));
            }
            try {
              const parsed = responseBody ? JSON.parse(responseBody) : {};
              resolve(parsed as T);
            } catch {
              resolve({} as T);
            }
          });
        },
      );

      req.on('error', (e) => reject(e));

      if (body) {
        req.write(body);
      }
      req.end();
    });
  }
}

export const googleDriveService = new GoogleDriveService();
