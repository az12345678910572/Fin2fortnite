const http = require('http');
const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

const PORT = 8080;
const DIR = __dirname;

const visitors = new Map();

function cleanVisitors() {
    const now = Date.now();
    for (const [id, data] of visitors) {
        if (now - data.lastSeen > 15000) visitors.delete(id);
    }
}

function getVisitorCount() {
    cleanVisitors();
    return visitors.size;
}

const MIME = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.txt': 'text/plain',
    '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    if (url.pathname === '/api/heartbeat') {
        const ip = req.socket.remoteAddress || 'unknown';
        const id = url.searchParams.get('id') || ip;
        visitors.set(id, { lastSeen: Date.now() });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ online: getVisitorCount() }));
        return;
    }

    if (url.pathname === '/api/list') {
        const dir = path.join(DIR, decodeURIComponent(url.searchParams.get('dir') || '.'));
        fs.readdir(dir, (err, files) => {
            if (err) { res.writeHead(404); res.end('[]'); return; }
            const filtered = files.filter(f => /\.(png|jpg|jpeg|gif|svg)$/i.test(f));
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(filtered));
        });
        return;
    }

    if (url.pathname === '/api/download') {
        const pseudo = url.searchParams.get('pseudo') || 'malux';
        const screenDir = path.join(DIR, pseudo, 'screen');
        fs.readdir(screenDir, (err, files) => {
            if (err) { res.writeHead(404); res.end('No files'); return; }
            const images = files.filter(f => /\.(png|jpg|jpeg|gif|svg)$/i.test(f));
            if (images.length === 0) { res.writeHead(404); res.end('No images'); return; }

            res.writeHead(200, {
                'Content-Type': 'application/zip',
                'Content-Disposition': 'attachment; filename="' + pseudo + '-screens.zip"'
            });

            const archive = new archiver.ZipArchive('zip', { zlib: { level: 9 } });
            archive.pipe(res);

            images.forEach(file => {
                archive.file(path.join(screenDir, file), { name: file });
            });

            archive.finalize();
        });
        return;
    }

    let filePath = path.join(DIR, decodeURIComponent(url.pathname === '/' ? 'index.html' : url.pathname));
    const ext = path.extname(filePath).toLowerCase();

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not found');
            return;
        }
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
    });
}).listen(PORT, () => {
    console.log(`\n  Leak2tete en ligne sur http://localhost:${PORT}\n`);
});
