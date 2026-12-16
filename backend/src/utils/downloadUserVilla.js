import fs from 'fs';
import path from 'path';
import https from 'https';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Exact modern architectural villa with swimming pool & glowing outdoor deck
const imageUrl = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1920&q=90';
const targetPath = path.resolve(__dirname, '../../../frontend/public/login_house_user.jpg');

console.log('Downloading user requested villa image...');

const file = fs.createWriteStream(targetPath);
https.get(imageUrl, (response) => {
  if (response.statusCode === 301 || response.statusCode === 302) {
    https.get(response.headers.location, (res) => {
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log('✅ User villa background image saved to frontend/public/login_house_user.jpg');
      });
    });
  } else {
    response.pipe(file);
    file.on('finish', () => {
      file.close();
      console.log('✅ User villa background image saved to frontend/public/login_house_user.jpg');
    });
  }
}).on('error', (err) => {
  console.error('Error downloading user villa image:', err);
});
