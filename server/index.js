const express = require('express');
const cors = require('cors');
const YTDlpWrap = require('yt-dlp-wrap').default;
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const { promisify } = require('util');
const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;

const execFileAsync = promisify(execFile);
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

// YouTube entrega imagen y sonido por separado: se descargan a una carpeta
// temporal y se unen (o se pasan a MP3) con ffmpeg. Quien llama borra tempDir.
const downloadMedia = async (url, isMp3) => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'conversor-'));
    try {
        const format = isMp3
            ? ['-f', 'ba/b']
            : ['-f', 'bv*[vcodec^=avc1]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b', '--merge-output-format', 'mp4'];
        await ytDlpWrap.execPromise([
            ...BASE_ARGS, ...format,
            '--ffmpeg-location', ffmpegPath,
            '--windows-filenames',
            '-o', path.join(tempDir, '%(title).120B.%(ext)s'),
            url,
        ]);

        const downloaded = fs.readdirSync(tempDir)[0];
        if (!downloaded) throw new Error('ERROR: no se ha generado ningún archivo');
        let file = path.join(tempDir, downloaded);

        if (isMp3) {
            const mp3 = path.join(tempDir, `${path.parse(downloaded).name}.mp3`);
            if (mp3 !== file) {
                await execFileAsync(ffmpegPath, ['-y', '-loglevel', 'error', '-i', file, '-vn', '-b:a', '192k', mp3]);
                file = mp3;
            }
        }
        return { file, tempDir };
    } catch (error) {
        removeDir(tempDir);
        throw error;
    }
};

const removeDir = (dir) => fs.rm(dir, { recursive: true, force: true }, () => {});

app.get('/api/download', async (req, res) => {
    const isMp3 = req.query.format === 'mp3';
    const url = parseVideoUrl(req.query.url);
    if (!url) return res.status(400).json({ error: 'Enlace no válido. Usa YouTube, TikTok o Instagram.' });

    console.log(`Download request for: ${url} [${isMp3 ? 'mp3' : 'mp4'}]`);
    try {
        const { file, tempDir } = await downloadMedia(url, isMp3);
        res.download(file, path.basename(file), () => removeDir(tempDir));
    } catch (error) {
        console.error('Download error:', error);
        if (!res.headersSent) res.status(500).send(`No se pudo descargar: ${getErrorReason(error)}`);
    }
});

// Guarda el vídeo en este ordenador (lo usa n8n): Vídeos/Conversor/<carpeta>/<título>
const SAVE_DIR = process.env.DOWNLOAD_DIR || path.join(os.homedir(), 'Videos', 'Conversor');

const cleanFolderName = (value) => String(value || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+|[. ]+$/g, '')
    .slice(0, 80) || 'Sin carpeta';

const freePath = (dir, filename) => {
    const { name, ext } = path.parse(filename);
    let target = path.join(dir, filename);
    for (let i = 2; fs.existsSync(target); i += 1) target = path.join(dir, `${name} (${i})${ext}`);
    return target;
};

app.post('/api/save', async (req, res) => {
    // Los navegadores mandan Origin: así ninguna web puede guardar archivos en tu PC.
    if (req.headers.origin || process.env.RENDER) return res.status(403).json({ error: 'No permitido' });

    const isMp3 = req.body?.format === 'mp3';
    const url = parseVideoUrl(req.body?.url);
    if (!url) return res.status(400).json({ error: 'Enlace no válido. Usa YouTube, TikTok o Instagram.' });

    console.log(`Save request for: ${url} [${isMp3 ? 'mp3' : 'mp4'}]`);
    try {
        const { file, tempDir } = await downloadMedia(url, isMp3);
        try {
            const folder = path.join(SAVE_DIR, cleanFolderName(req.body.folder));
            fs.mkdirSync(folder, { recursive: true });
            const target = freePath(folder, path.basename(file));
            await fs.promises.copyFile(file, target);
            res.json({ ok: true, name: path.basename(target), path: target });
        } finally {
            removeDir(tempDir);
        }
    } catch (error) {
        console.error('Save error:', error);
        res.status(500).json({ error: getErrorReason(error) });
    }
});

ensuresYtDlp().then(() => {
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
}).catch(err => {
    console.error('Failed to initialize yt-dlp:', err);
});
