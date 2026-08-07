const fs = require('fs');
let lines = fs.readFileSync('src/routes/chat.router.ts', 'utf8').split('\n');
lines[119] = "    return { status: 'success', message: \Action \ completed safely (details: \)\ }";
fs.writeFileSync('src/routes/chat.router.ts', lines.join('\n'));
