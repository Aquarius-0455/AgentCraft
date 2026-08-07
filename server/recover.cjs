const fs = require('fs');
const log = fs.readFileSync('C:/Users/limin.cao/.gemini/antigravity/brain/3b013b7c-f808-4110-99bd-532a91852b00/.system_generated/logs/transcript_full.jsonl', 'utf8');
const lines = log.split('\n');
let bestContent = '';
for (let i = lines.length - 1; i >= 0; i--) {
  if (lines[i].includes('import { Router, type Request')) {
    const match = lines[i].match(/\"replacementContent\":\"(.*?)\"/);
    if (match) {
       bestContent = match[1].replace(/\\n/g, '\n').replace(/\\\"/g, '\"');
       break;
    }
    const viewMatch = lines[i].match(/1: import { Router, type Request/);
    if (viewMatch) {
       // Need to parse out the file content from the view file output
       // which is harder. Let's just dump the line to inspect
       fs.writeFileSync('temp.txt', lines[i]);
       console.log('FOUND VIEW');
       process.exit(0);
    }
  }
}
if (bestContent) {
   fs.writeFileSync('src/routes/chat.router.ts', bestContent);
   console.log('RESTORED');
} else {
   console.log('NOT FOUND');
}
