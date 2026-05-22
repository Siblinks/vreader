const http = require('http');
const fs = require('fs');
const path = require('path');
const port = process.env.PORT || 8000;

const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.txt': 'text/plain',
};

const root = path.join(__dirname);

const server = http.createServer((req, res) => {
  let filePath = path.join(root, req.url.split('?')[0]);
  if (req.url === '/' || req.url === '') filePath = path.join(root, 'index.html');
  fs.stat(filePath, (err, stats) => {
    if (err) { res.statusCode = 404; res.end('Not found'); return; }
    if (stats.isDirectory()) filePath = path.join(filePath, 'index.html');
    const ext = path.extname(filePath).toLowerCase();
    const type = mime[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', type);
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => { res.statusCode = 500; res.end('Server error'); });
    stream.pipe(res);
  });
});

server.listen(port, () => console.log(`Static server running at http://localhost:${port}/`));
