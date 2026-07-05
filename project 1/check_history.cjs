const fs = require('fs');
const path = require('path');

const historyPath = 'C:/Users/SUJAL/AppData/Roaming/Code/User/History';
const dirs = fs.readdirSync(historyPath);

const targetFiles = ['dashboard.jsx', 'index.css', 'app.css'];

for (const dir of dirs) {
  const dirPath = path.join(historyPath, dir);
  const entriesFile = path.join(dirPath, 'entries.json');
  if (!fs.existsSync(entriesFile)) continue;

  try {
    const data = JSON.parse(fs.readFileSync(entriesFile, 'utf8'));
    const resourceUrl = decodeURIComponent(data.resource || '').toLowerCase();
    
    for (const tf of targetFiles) {
      if (resourceUrl.endsWith(tf)) {
        console.log(`Found ${tf} in ${dir}`);
        console.log('Resource:', resourceUrl);
        if (data.entries) {
          data.entries.forEach(e => {
            console.log('  Entry:', new Date(e.timestamp).toISOString(), e.id);
          });
        }
      }
    }
  } catch (e) {}
}
