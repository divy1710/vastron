import '../config/env';
import { neonStorageService } from '../modules/storage/storage.service';

async function main() {
  const status = await neonStorageService.testConnection();
  console.log('1. Connection status:', JSON.stringify(status));
  if (!status.reachable) {
    process.exit(1);
  }

  const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
  const jpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);

  const pdfRes = await neonStorageService.uploadFile({
    buffer: pdfBuf,
    originalFileName: 'live-test-invoice.pdf',
    mimeType: 'application/pdf',
    factoryId: 'live-smoke-test',
    module: 'sales-purchase',
    entityType: 'invoice',
    entityId: 'smoke-inv-1',
  });
  console.log('2. Uploaded PDF:', pdfRes.objectKey, 'size:', pdfRes.fileSize);

  const jpgRes = await neonStorageService.uploadFile({
    buffer: jpgBuf,
    originalFileName: 'live-test-cheque.jpg',
    mimeType: 'image/jpeg',
    factoryId: 'live-smoke-test',
    module: 'cheque-photos',
    entityType: 'cheque_photo',
    entityId: 'smoke-pay-1',
  });
  console.log('3. Uploaded Cheque:', jpgRes.objectKey, 'size:', jpgRes.fileSize);

  const existsPdf = await neonStorageService.fileExists(pdfRes.objectKey);
  const metaPdf = await neonStorageService.getFileMetadata(pdfRes.objectKey);
  console.log('4. PDF exists:', existsPdf, 'contentType:', metaPdf.contentType, 'len:', metaPdf.contentLength);

  const viewUrl = await neonStorageService.getPresignedViewUrl(
    pdfRes.objectKey,
    'live-test-invoice.pdf',
    'application/pdf',
    60,
  );
  const viewResp = await fetch(viewUrl);
  const viewBytes = Buffer.from(await viewResp.arrayBuffer());
  console.log(
    '5. Presigned PDF view:',
    viewResp.status,
    'type:',
    viewResp.headers.get('content-type'),
    'disp:',
    viewResp.headers.get('content-disposition'),
    'bytesMatch:',
    viewBytes.equals(pdfBuf),
  );

  const dlUrl = await neonStorageService.getPresignedDownloadUrl(
    jpgRes.objectKey,
    'live-test-cheque.jpg',
    'image/jpeg',
    60,
  );
  const dlResp = await fetch(dlUrl);
  const dlBytes = Buffer.from(await dlResp.arrayBuffer());
  console.log(
    '6. Presigned Cheque download:',
    dlResp.status,
    'type:',
    dlResp.headers.get('content-type'),
    'disp:',
    dlResp.headers.get('content-disposition'),
    'bytesMatch:',
    dlBytes.equals(jpgBuf),
  );

  const expiredUrl = await neonStorageService.getPresignedViewUrl(
    pdfRes.objectKey,
    'live-test-invoice.pdf',
    'application/pdf',
    1,
  );
  await new Promise((r) => setTimeout(r, 2200));
  const expResp = await fetch(expiredUrl);
  console.log('7. Expired presigned URL status:', expResp.status);

  await neonStorageService.deleteFile(pdfRes.objectKey);
  await neonStorageService.deleteFile(jpgRes.objectKey);
  const afterDel = await neonStorageService.fileExists(pdfRes.objectKey);
  console.log('8. Deleted cleanup, exists after delete:', afterDel);
}

main().catch((err) => {
  console.error('LIVE TEST FAILED:', err);
  process.exit(1);
});
