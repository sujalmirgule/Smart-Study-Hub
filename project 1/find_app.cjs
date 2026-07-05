const fs = require('fs');
const text = fs.readFileSync('C:/Users/SUJAL/.gemini/antigravity/brain/fe947fba-2dd9-4899-80f8-536bcb25fa91/.system_generated/logs/overview.txt', 'utf8');

const regex = /App\.jsx/g;
let match;
while ((match = regex.exec(text)) !== null) {
  console.log(text.substring(match.index - 50, match.index + 50));
}
