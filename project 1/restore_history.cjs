const fs = require('fs');
const path = require('path');

const historyPath = 'C:/Users/SUJAL/AppData/Roaming/Code/User/History';
const projectPath = 'd:/Smart Study Hub/project 1/src';

const filesToRestore = [
  'App.css',
  'Dashboard.css',
  'Dashboard.jsx',
  'index.css',
  'pages/ExamsPage.jsx',
  'pages/FocusModePage.jsx',
  'pages/Pages.css',
  'pages/PlannerPage.jsx',
  'pages/RevisionPage.jsx',
  'pages/TasksPage.jsx',
  'pages/FocusTimerPage.jsx',
  'pages/AISuggestionsPage.jsx',
  'App.jsx',
  'main.jsx'
];

const targetTime = new Date('2026-04-27T06:00:00Z').getTime();

if (!fs.existsSync(historyPath)) {
  console.log('History path not found.');
  process.exit(1);
}

const dirs = fs.readdirSync(historyPath);

for (const relFilePath of filesToRestore) {
  const fullFilePath = path.join(projectPath, relFilePath).toLowerCase().replace(/\\/g, '/');
  
  let bestEntry = null;
  let bestTime = 0;
  let bestDir = '';

  for (const dir of dirs) {
    const dirPath = path.join(historyPath, dir);
    const entriesFile = path.join(dirPath, 'entries.json');
    if (!fs.existsSync(entriesFile)) continue;

    try {
      const data = JSON.parse(fs.readFileSync(entriesFile, 'utf8'));
      const resourceUrl = data.resource || '';
      
      // resourceUrl is like file:///d%3A/Smart%20Study%20Hub/project%201/src/Dashboard.jsx
      const decodedUrl = decodeURIComponent(resourceUrl).toLowerCase().replace(/\\/g, '/');
      
      if (decodedUrl.endsWith(fullFilePath)) {
        // Find the latest entry before targetTime
        if (data.entries && data.entries.length > 0) {
          for (const entry of data.entries) {
            if (entry.timestamp < targetTime && entry.timestamp > bestTime) {
              bestTime = entry.timestamp;
              bestEntry = entry;
              bestDir = dirPath;
            }
          }
        }
      }
    } catch (e) {
      // Ignore parse errors
    }
  }

  if (bestEntry) {
    const sourceFile = path.join(bestDir, bestEntry.id);
    const destFile = path.join(projectPath, relFilePath);
    if (fs.existsSync(sourceFile)) {
      console.log(`Restoring ${relFilePath} from ${new Date(bestTime).toISOString()}`);
      fs.copyFileSync(sourceFile, destFile);
    } else {
      console.log(`Source file ${sourceFile} missing for ${relFilePath}`);
    }
  } else {
    console.log(`Could not find history before target time for ${relFilePath}`);
  }
}
