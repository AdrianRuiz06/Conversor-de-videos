const express = require('express');
const cors = require('cors');
const YTDlpWrap = require('yt-dlp-wrap').default;
const path = require('path');
const fs = require('fs');
// Node 18+ has native fetch.

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

// We specifically want the macOS standalone binary to avoid python dependency issues
const BINARY_FILENAME = 'yt-dlp_macos';
const BINARY_URL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos';
const ytDlpBinaryPath = path.join(__dirname, BINARY_FILENAME);

// Initialize with the path, but we might need to download it first
let ytDlpWrap;

const downloadFile = async (url, dest) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`unexpected response ${response.statusText}`);
    const fileStream = fs.createWriteStream(dest);
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    fs.writeFileSync(dest, buffer);
};

const ensureYtDlp = async () => {
    // If binary exists but is small (error html?) or we just want to be sure, check size? 
    // For now, if it exists we assume it's good. 
    // If previous attempt left a bad file (e.g. index.js was running old code), we might want to delete it if it's not executable.

    if (!fs.existsSync(ytDlpBinaryPath)) {
        console.log(`Downloading ${BINARY_FILENAME} from ${BINARY_URL}...`);
        try {
            await downloadFile(BINARY_URL, ytDlpBinaryPath);
            console.log('Download complete.');

            // Make executable using fs (chmod +x)
            fs.chmodSync(ytDlpBinaryPath, 0o755);
            console.log('Binary made executable.');
        } catch (err) {
            console.error('Failed to download binary:', err);
            throw err;
        }
    } else {
        console.log(`Binary exists at ${ytDlpBinaryPath}`);
        // Ensure it is executable even if it exists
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
        // If verification fails, maybe delete and retry?
        // fs.unlinkSync(ytDlpBinaryPath);
    }
};

app.post('/api/info', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    try {
        console.log(`Fetching info for: ${url}`);
        const metadata = await ytDlpWrap.getVideoInfo(url);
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
        res.status(500).json({ error: 'Failed to fetch video info', details: error.message });
    }
});

app.get('/api/download', (req, res) => {
    const { url, format } = req.query;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    console.log(`Download request for: ${url} [${format}]`);

    let ytArgs = [url];

    if (format === 'mp3') {
        // Audio: try best audio
        ytArgs.push('-f', 'bestaudio/best');
        res.header('Content-Disposition', 'attachment; filename="audio.m4a"');
        res.header('Content-Type', 'audio/mp4');
    } else {
        // Video: try best
        ytArgs.push('-f', 'best');
        res.header('Content-Disposition', 'attachment; filename="video.mp4"');
        res.header('Content-Type', 'video/mp4');
    }

    try {
        const stream = ytDlpWrap.execStream(ytArgs);
        stream.pipe(res);

        stream.on('error', (err) => {
            console.error('Stream error:', err);
            if (!res.headersSent) {
                res.status(500).send('Download failed');
            }
        });
    } catch (error) {
        console.error('Download setup error:', error);
        if (!res.headersSent) res.status(500).send('Download failed');
    }
});

ensureYtDlp().then(() => {
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
}).catch(err => {
    console.error('Failed to initialize yt-dlp:', err);
});
