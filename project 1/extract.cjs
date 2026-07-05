const fs = require('fs');

const logPath = 'C:/Users/SUJAL/.gemini/antigravity/brain/fe947fba-2dd9-4899-80f8-536bcb25fa91/.system_generated/logs/overview.txt';
const text = fs.readFileSync(logPath, 'utf8');

// Regex to capture view_file outputs
const regex = /"name":"view_file"[\s\S]*?"output":"(?:Created At:[^\n]+\nCompleted At:[^\n]+\n)?File Path: [^\n]+\nTotal Lines: [^\n]+\nTotal Bytes: [^\n]+\nShowing lines [^\n]+\n[^\n]+\n([\s\S]*?)(?:The above content shows the entire, complete file contents|The above content does NOT show)/g;

let files = {};
let match;
const outDir = 'C:/Users/SUJAL/.gemini/antigravity/brain/e3254bed-2a18-4e4c-9b17-3821311b7139/scratch';
fs.mkdirSync(outDir, { recursive: true });

while ((match = regex.exec(text)) !== null) {
  const content = match[1];
  const pre = text.substring(Math.max(0, match.index - 500), match.index);
  const pathMatch = pre.match(/"AbsolutePath":"([^"]+)"/);
  if (pathMatch) {
    const filePath = pathMatch[1].replace(/\\\\/g, '\\');
    if (!files[filePath]) {
      files[filePath] = content.split('\n').map(line => line.replace(/^\d+:\s?/, '')).join('\n').replace(/\n$/, '');
      console.log('Recovered', filePath);
      const outPath = outDir + '/' + filePath.split('\\\\').pop().split('/').pop() + '.txt';
      fs.writeFileSync(outPath, files[filePath]);
    }
  }
}
