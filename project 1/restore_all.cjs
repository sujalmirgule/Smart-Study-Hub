const fs = require('fs');
const path = require('path');

const historyPath = 'C:/Users/SUJAL/AppData/Roaming/Code/User/History';
const dirs = fs.readdirSync(historyPath);

const targetFiles = [
  'dashboard.css', 'dashboard.jsx', 'index.css', 'app.css', 'app.jsx', 'main.jsx', 'pages.css',
  'plannerpage.jsx', 'taskspage.jsx', 'examspage.jsx', 'focusmodepage.jsx', 'focustimerpage.jsx',
  'revisionpage.jsx', 'aisuggestionspage.jsx'
];

let allEntries = [];
const cutoffTime = new Date('2026-04-27T00:00:00Z').getTime();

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
            if (e.timestamp < cutoffTime) {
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
            }
          });
        }
      }
    }
  } catch (e) {}
}

allEntries.sort((a, b) => b.timestamp - a.timestamp);

targetFiles.forEach(tf => {
  const latest = allEntries.find(e => e.file === tf);
  if (latest) {
    console.log(`LATEST ${tf} (Size: ${latest.size}):`);
    console.log(`  Date: ${new Date(latest.timestamp).toISOString()}`);
    console.log(`  Resource: ${latest.resource}`);
    
    const sourcePath = path.join(latest.dir, latest.id);
    let destName = tf;
    if (tf === 'dashboard.css') destName = 'Dashboard.css';
    if (tf === 'dashboard.jsx') destName = 'Dashboard.jsx';
    if (tf === 'app.css') destName = 'App.css';
    if (tf === 'app.jsx') destName = 'App.jsx';
    if (tf === 'main.jsx') destName = 'main.jsx';
    if (tf === 'index.css') destName = 'index.css';
    if (tf === 'pages.css') destName = 'pages/Pages.css';
    if (tf === 'plannerpage.jsx') destName = 'pages/PlannerPage.jsx';
    if (tf === 'taskspage.jsx') destName = 'pages/TasksPage.jsx';
    if (tf === 'examspage.jsx') destName = 'pages/ExamsPage.jsx';
    if (tf === 'focusmodepage.jsx') destName = 'pages/FocusModePage.jsx';
    if (tf === 'focustimerpage.jsx') destName = 'pages/FocusTimerPage.jsx';
    if (tf === 'revisionpage.jsx') destName = 'pages/RevisionPage.jsx';
    if (tf === 'aisuggestionspage.jsx') destName = 'pages/AISuggestionsPage.jsx';

    const destPath = path.join('d:/Smart Study Hub/project 1/src', destName);
    console.log(`  Copying to ${destPath}`);
    fs.copyFileSync(sourcePath, destPath);
  } else {
    console.log(`NO VALID HISTORY FOUND FOR ${tf}`);
  }
});
