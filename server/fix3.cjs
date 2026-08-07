const fs = require('fs');
let lines = fs.readFileSync('src/routes/chat.router.ts', 'utf8').split('\n');
lines[228] = "      'ok ' +";
lines[229] = "      'ok ' +";
fs.writeFileSync('src/routes/chat.router.ts', lines.join('\n'));
