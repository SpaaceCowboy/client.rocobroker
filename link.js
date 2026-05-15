const https = require('https');

function shortenUrl(longUrl) {
  return new Promise((resolve, reject) => {
    const encodedUrl = encodeURIComponent(longUrl);
    const apiUrl = `https://is.gd/create.php?format=simple&url=${encodedUrl}`;

    https.get(apiUrl, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve(data.trim()));
    }).on('error', reject);
  });

// --- Usage ---
const longUrl = process.argv[2];

if (!longUrl) {
  console.error('Usage: node shorten.js <url>');
  process.exit(1);
}

shortenUrl(longUrl)
  .then(short => console.log('Shortened URL:', short))
  .catch(err => console.error('Error:', err.message));