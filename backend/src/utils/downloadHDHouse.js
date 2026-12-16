import fs from 'fs';
import path from 'path';
import https from 'https';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const imageUrl = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1920&q=90';
const targetPath = path.resolve(__dirname, '../../../frontend/public/login_house_hd.jpg');

console.log('Downloading HD House image...');

const file = fs.createWriteStream(targetPath);
https.get(imageUrl, (response) => {
  if (response.statusCode === 301 || response.statusCode === 302) {
    https.get(response.headers.location, (res) => {
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log('✅ HD House image saved successfully to frontend/public/login_house_hd.jpg');
      });
    });
  } else {
    response.pipe(file);
    file.on('finish', () => {
      file.close();
      console.log('✅ HD House image saved successfully to frontend/public/login_house_hd.jpg');
    });
  }
}).on('error', (err) => {
  console.error('Error downloading image:', err);
});
