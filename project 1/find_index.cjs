const fs = require('fs');
const path = require('path');

const historyPath = 'C:/Users/SUJAL/AppData/Roaming/Code/User/History';
const dirs = fs.readdirSync(historyPath);

let allEntries = [];

for (const dir of dirs) {
  const dirPath = path.join(historyPath, dir);
  const entriesFile = path.join(dirPath, 'entries.json');
  if (!fs.existsSync(entriesFile)) continue;

  try {
    const data = JSON.parse(fs.readFileSync(entriesFile, 'utf8'));
    const resourceUrl = decodeURIComponent(data.resource || '').toLowerCase();
    
    if (resourceUrl.endsWith('index.css')) {
      if (data.entries) {
        data.entries.forEach(e => {
          const sourcePath = path.join(dirPath, e.id);
          if (fs.existsSync(sourcePath)) {
            const stat = fs.statSync(sourcePath);
            if (stat.size > 0) {
              allEntries.push({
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
  } catch (e) {}
}

allEntries.sort((a, b) => b.timestamp - a.timestamp);

if (allEntries.length > 0) {
  const latest = allEntries[0]; // The absolute latest non-empty index.css
  console.log(`LATEST index.css (Size: ${latest.size}):`);
  console.log(`  Date: ${new Date(latest.timestamp).toISOString()}`);
  console.log(`  Resource: ${latest.resource}`);
  
  const sourcePath = path.join(latest.dir, latest.id);
  const destPath = 'd:/Smart Study Hub/project 1/src/index.css';
  fs.copyFileSync(sourcePath, destPath);
} else {
  console.log('NO NON-EMPTY index.css FOUND IN HISTORY');
}
