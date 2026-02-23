const fs = require('fs');
const path = require('path');

const filePath = '/Users/brittaniebuffie/Downloads/zerogravityclaw-antigravity.txt';
// Target directory for the UI files
const targetDir = '/Users/brittaniebuffie/Brittanie Buffie IUL Dropbox/Brittanie McClain/gravityclaw/gravityclaw-desktop';
// Target directory for the backend server files
const serverTargetDir = '/Users/brittaniebuffie/Brittanie Buffie IUL Dropbox/Brittanie McClain/gravityclaw'; 

const content = fs.readFileSync(filePath, 'utf8');
const lines = content.split('\n');

let currentFile = null;
let fileLines = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];

  // Regex to look for FILE: path/to/file.ext
  const fileMatch = line.match(/^FILE:\s+(.*)/);
  if (fileMatch) {
    if (currentFile && fileLines.length > 0) {
      saveFile(currentFile, fileLines.join('\n'));
    }
    currentFile = fileMatch[1].trim();
    fileLines = [];
    continue;
  }

  // Skip the divider rows like ========
  if (line.match(/^={10,}/)) {
    continue;
  }

  if (currentFile) {
    fileLines.push(line);
  }
}

if (currentFile && fileLines.length > 0) {
  saveFile(currentFile, fileLines.join('\n'));
}

function saveFile(filename, data) {
  // Ignore base config files to not blow up the desktop electron setup
  if (['package.json', 'vite.config.ts', 'tsconfig.json', 'tsconfig.node.json', 'index.html', 'vite-env.d.ts', '.eslintrc.cjs', '.gitignore', 'README.md'].includes(filename) || filename.startsWith('src/vite') ) {
    return;
  }

  let fullPath = path.join(targetDir, filename);

  // For the backend server files (e.g. src/server/*), output them to the parent gravityclaw/src/dashboard-server directory.
  if (filename.startsWith('src/server/')) {
    const serverFilename = filename.replace('src/server/', 'src/dashboard-server/');
    fullPath = path.join(serverTargetDir, serverFilename);
  }

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, data.trim() + '\n', 'utf8');
  console.log('Saved:', fullPath);
}
