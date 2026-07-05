const fs = require('fs');

const logPath = 'C:/Users/SUJAL/.gemini/antigravity/brain/fe947fba-2dd9-4899-80f8-536bcb25fa91/.system_generated/logs/overview.txt';
if (!fs.existsSync(logPath)) {
  console.log('Log file not found:', logPath);
  process.exit(1);
}

const text = fs.readFileSync(logPath, 'utf8');

// Regex to find view_file calls
// We look for:
// "name":"view_file"
// ...
// "AbsolutePath":"(.*?)"
// ...
// "name":"view_file" ... "output":"...
// It's safer to just search for the output blocks since they contain the File Path:
// "output":"Created At: ...\nCompleted At: ...\nFile Path: `file:///...`\nTotal Lines: ...\nTotal Bytes: ...\nShowing lines 1 to ...\nThe following code has been modified to include a line number before every line...\n<lines>\nThe above content shows the entire, complete file contents"

const outRegex = /"name":"view_file"[\s\S]*?"output":"(?:Created At:[^\n]+\nCompleted At:[^\n]+\n)?File Path: `file:\/\/\/([^`]+)`\nTotal Lines: [^\n]+\nTotal Bytes: [^\n]+\nShowing lines [^\n]+\n[^\n]+\n([\s\S]*?)(?:The above content shows the entire, complete file contents|The above content does NOT show)/g;

let recoveredFiles = {};
let match;

while ((match = outRegex.exec(text)) !== null) {
  let filePath = decodeURIComponent(match[1]);
  // Handle Windows paths
  if (filePath.startsWith('/')) { // e.g. /D:/...
      filePath = filePath.slice(1);
  }
  filePath = filePath.replace(/\//g, '\\');
  
  if (!recoveredFiles[filePath]) {
    const rawContent = match[2];
    // Strip line numbers: "1: const..." -> "const..."
    const lines = rawContent.split('\n');
    const cleanedLines = lines.map(line => {
        const match = line.match(/^\d+:\s?(.*)$/);
        return match ? match[1] : line;
    });
    // Remove the last empty line if any, because split might add one. Actually join directly.
    // The last line might be empty or not. Let's just join.
    let finalContent = cleanedLines.join('\n');
    if (finalContent.endsWith('\n')) {
        finalContent = finalContent.slice(0, -1);
    }
    
    recoveredFiles[filePath] = finalContent;
    console.log('Recovered first instance of:', filePath);
  }
}

// Now write them back
for (const [filePath, content] of Object.entries(recoveredFiles)) {
  if (filePath.toLowerCase().includes('project 1')) {
      console.log('Writing back to:', filePath);
      fs.writeFileSync(filePath, content, 'utf8');
  }
}

console.log('Done.');
