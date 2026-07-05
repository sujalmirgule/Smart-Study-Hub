const fs = require('fs');

const text = fs.readFileSync('C:/Users/SUJAL/.gemini/antigravity/brain/fe947fba-2dd9-4899-80f8-536bcb25fa91/.system_generated/logs/overview.txt', 'utf8');

const regex = /"name":"view_file"[\s\S]*?"AbsolutePath":"[^"]*App\.jsx"[\s\S]*?"output":"(?:Created At:[^\n]+\nCompleted At:[^\n]+\n)?File Path: `file:\/\/\/[^`]+`\nTotal Lines: [^\n]+\nTotal Bytes: [^\n]+\nShowing lines [^\n]+\n[^\n]+\n([\s\S]*?)(?:The above content|<truncated)/g;

let match;
let i = 1;
while ((match = regex.exec(text)) !== null) {
  console.log(`CHUNK ${i} size: ${match[1].length}`);
  fs.writeFileSync(`chunk_${i}.txt`, match[1]);
  i++;
}
