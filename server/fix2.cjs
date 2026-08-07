const fs = require('fs');
let lines = fs.readFileSync('src/routes/chat.router.ts', 'utf8').split('\n');

lines[228] = "      ok +";
lines[267] = "        // ok AI ok";
lines.splice(268, 0, "        appendMessage(currentSessionId, {");
lines[274] = "        // ok 20 ok";
lines.splice(275, 0, "        const history = getMessages(currentSessionId)");
lines[279] = "          const cleanText = rawText.replace(/^[\\s]+/, '')";
lines[286] = "    // okAI ok SSE ok";
lines.splice(287, 0, "    result.pipeDataStreamToResponse(res, {");

fs.writeFileSync('src/routes/chat.router.ts', lines.join('\n'));
