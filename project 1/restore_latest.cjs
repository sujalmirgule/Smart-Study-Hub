const fs = require('fs');
const path = require('path');

const historyPath = 'C:/Users/SUJAL/AppData/Roaming/Code/User/History';
const dirs = fs.readdirSync(historyPath);

const targetFiles = ['dashboard.jsx', 'index.css', 'app.css'];
let allEntries = [];

for (const dir of dirs) {
  const dirPath = path.join(historyPath, dir);
  const entriesFile = path.join(dirPath, 'entries.json');
  if (!fs.existsSync(entriesFile)) continue;

  try {
    const data = JSON.parse(fs.readFileSync(entriesFile, 'utf8'));
    const resourceUrl = decodeURIComponent(data.resource || '').toLowerCase();
    
    for (const tf of targetFiles) {
      if (resourceUrl.endsWith(tf)) {
        if (data.entries) {
          data.entries.forEach(e => {
            const sourcePath = path.join(dirPath, e.id);
            if (fs.existsSync(sourcePath)) {
              const stat = fs.statSync(sourcePath);
              if (stat.size > 0) {
                allEntries.push({
                  file: tf,
                  resource: resourceUrl,
                  timestamp: e.timestamp,
                  id: e.id,
                  dir: dirPath,
                  size: stat.size
                });
              }
            }
          });
        }
      }
    }
  } catch (e) {}
}

allEntries.sort((a, b) => b.timestamp - a.timestamp);

['dashboard.jsx', 'index.css', 'app.css'].forEach(tf => {
  const latest = allEntries.find(e => e.file === tf);
  if (latest) {
    console.log(`LATEST ${tf} (Size: ${latest.size}):`);
    console.log(`  Date: ${new Date(latest.timestamp).toISOString()}`);
    console.log(`  Resource: ${latest.resource}`);
    
    const sourcePath = path.join(latest.dir, latest.id);
    const destPath = path.join('d:/Smart Study Hub/project 1/src', tf === 'dashboard.jsx' ? 'Dashboard.jsx' : (tf === 'app.css' ? 'App.css' : tf));
    console.log(`  Copying from ${sourcePath} to ${destPath}`);
    fs.copyFileSync(sourcePath, destPath);
  } else {
    console.log(`NO NON-EMPTY ENTRIES FOUND FOR ${tf}`);
  }
});
