const fs = require('fs');
let lines = fs.readFileSync('src/routes/chat.router.ts', 'utf8').split('\n');
for (let i = 0; i < lines.length; i++) {
  lines[i] = lines[i].replace(/'ok\?/g, "'ok'");
  lines[i] = lines[i].replace(/'ok\?,/g, "'ok',");
  lines[i] = lines[i].replace(/ok\?/g, "ok");
  if (i === 227) { // 228: ok AgentCraft ok +
    lines[i] = "      You are AgentCraft. +";
  }
}
fs.writeFileSync('src/routes/chat.router.ts', lines.join('\n'));
