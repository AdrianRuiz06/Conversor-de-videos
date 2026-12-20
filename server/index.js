const express = require('express');
const cors = require('cors');
const YTDlpWrap = require('yt-dlp-wrap').default;
const path = require('path');
const fs = require('fs');
const os = require('os');
// Node 18+ has native fetch.

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Dynamic binary selection based on OS
const getBinaryFilename = () => {
    const platform = os.platform();
    if (platform === 'darwin') return 'yt-dlp_macos';
    if (platform === 'win32') return 'yt-dlp.exe';
    if (platform === 'linux') return 'yt-dlp_linux';
    // Fallback or error? Let's default to linux for cloud/container environments if unknown
    console.warn(`Unknown platform ${platform}, defaulting to linux binary`);
    return 'yt-dlp_linux';
};

const BINARY_FILENAME = getBinaryFilename();
const BINARY_URL = `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${BINARY_FILENAME}`;
const ytDlpBinaryPath = path.join(__dirname, BINARY_FILENAME);

// Initialize with the path, but we might need to download it first
let ytDlpWrap;

const downloadFile = async (url, dest) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`unexpected response ${response.statusText}`);
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    fs.writeFileSync(dest, buffer);
};

const ensuresYtDlp = async () => {
    if (!fs.existsSync(ytDlpBinaryPath)) {
        console.log(`Downloading ${BINARY_FILENAME} from ${BINARY_URL}...`);
        try {
            await downloadFile(BINARY_URL, ytDlpBinaryPath);
            console.log('Download complete.');
            fs.chmodSync(ytDlpBinaryPath, 0o755);
            console.log('Binary made executable.');
        } catch (err) {
            console.error('Failed to download binary:', err);
            throw err;
        }
    } else {
        console.log(`Binary exists at ${ytDlpBinaryPath}`);
        try {
            fs.chmodSync(ytDlpBinaryPath, 0o755);
        } catch (e) { console.error('Error setting permissions:', e); }
    }

    // Check if it works
    ytDlpWrap = new YTDlpWrap(ytDlpBinaryPath);
    try {
        const version = await ytDlpWrap.getVersion();
        console.log(`yt-dlp version: ${version}`);
    } catch (e) {
        console.error('Binary verification failed:', e);
    }
};

// Solo enlaces http(s) de las plataformas admitidas. Evita que se cuelen
// opciones de yt-dlp (--exec...) o direcciones internas en el parámetro url.
const ALLOWED_HOSTS = ['youtube.com', 'youtu.be', 'tiktok.com', 'instagram.com'];
const parseVideoUrl = (value) => {
    if (typeof value !== 'string') return null;
    try {
        const parsed = new URL(value);
        if (!['http:', 'https:'].includes(parsed.protocol)) return null;
        const ok = ALLOWED_HOSTS.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`));
        return ok ? parsed.href : null;
    } catch {
        return null;
    }
};

// YouTube necesita un motor de JavaScript: usamos el mismo Node que ejecuta el servidor.
const BASE_ARGS = ['--no-playlist', '--js-runtimes', `node:${process.execPath}`];

// Saca el motivo real del fallo de la salida de yt-dlp
const getErrorReason = (error) => {
    const line = String(error?.message || error).split('\n').filter((l) => l.startsWith('ERROR:')).pop();
    return line ? line.replace('ERROR:', '').trim() : 'Mira la terminal del servidor para ver el motivo.';
};

app.post('/api/info', async (req, res) => {
    const url = parseVideoUrl(req.body?.url);
    if (!url) return res.status(400).json({ error: 'Enlace no válido. Usa YouTube, TikTok o Instagram.' });

    try {
        console.log(`Fetching info for: ${url}`);
        const metadata = await ytDlpWrap.getVideoInfo([...BASE_ARGS, '-f', 'b/bv*+ba/ba', url]);
        res.json({
            title: metadata.title,
            thumbnail: metadata.thumbnail,
            duration: metadata.duration,
            platform: metadata.extractor_key,
            id: metadata.id,
            originalUrl: url
        });
    } catch (error) {
        console.error('Error fetching metadata:', error);
        res.status(500).json({ error: `No se pudo leer el vídeo: ${getErrorReason(error)}` });
    }
});

app.get('/api/download', (req, res) => {
    const { format } = req.query;
    const url = parseVideoUrl(req.query.url);
    if (!url) return res.status(400).json({ error: 'Enlace no válido. Usa YouTube, TikTok o Instagram.' });

    console.log(`Download request for: ${url} [${format}]`);

    let ytArgs = [...BASE_ARGS, url];

    if (format === 'mp3') {
        ytArgs.push('-f', 'bestaudio/best');
        res.header('Content-Disposition', 'attachment; filename="audio.m4a"');
        res.header('Content-Type', 'audio/mp4');
    } else {
        ytArgs.push('-f', 'best');
        res.header('Content-Disposition', 'attachment; filename="video.mp4"');
        res.header('Content-Type', 'video/mp4');
    }

    try {
        const stream = ytDlpWrap.execStream(ytArgs);
        stream.pipe(res);

        stream.on('error', (err) => {
            console.error('Stream error:', err);
            // Cannot send error if headers sent
        });
    } catch (error) {
        console.error('Download setup error:', error);
        if (!res.headersSent) res.status(500).send('Download failed');
    }
});

ensuresYtDlp().then(() => {
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
}).catch(err => {
    console.error('Failed to initialize yt-dlp:', err);
});
