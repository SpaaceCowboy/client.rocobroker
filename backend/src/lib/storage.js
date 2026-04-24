// Parspack S3-compatible object storage
// Docs: https://parspack.com/blog/hosting/p-c-s
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const logger = require('../logger');

let s3 = null;

function getS3() {
  if (s3) return s3;
  if (!process.env.S3_ENDPOINT) return null; // no S3 → local disk fallback
  s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || 'us-east-1',
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY,
      secretAccessKey: process.env.S3_SECRET_KEY,
    },
    forcePathStyle: true, // required for Parspack
  });
  return s3;
}

async function uploadFile(file) {
  const client = getS3();
  const key = `${Date.now()}-${Math.round(Math.random() * 1e6)}-${file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`;

  if (!client) {
    // Dev mode — no S3 configured, keep using local disk
    return '/uploads/' + file.filename;
  }

  try {
    const body = fs.readFileSync(file.path);
    await client.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      Body: body,
      ContentType: file.mimetype,
      ACL: 'public-read',
    }));

    // Delete local temp file
    fs.unlinkSync(file.path);

    const url = `${process.env.S3_PUBLIC_URL}/${key}`;
    logger.info({ key }, 'File uploaded to S3');
    return url;
  } catch (e) {
    logger.error(e, 'S3 upload failed, using local fallback');
    return '/uploads/' + file.filename;
  }
}

async function deleteFile(urlOrKey) {
  const client = getS3();
  if (!client) return;
  try {
    const key = urlOrKey.includes('://') ? urlOrKey.split('/').pop() : urlOrKey;
    await client.send(new DeleteObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
    }));
    logger.info({ key }, 'File deleted from S3');
  } catch (e) {
    logger.error(e, 'S3 delete failed');
  }
}

module.exports = { uploadFile, deleteFile };