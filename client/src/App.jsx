import React, { useState } from 'react';
import InputSection from './components/InputSection';
import PreviewCard from './components/PreviewCard';
import { getVideoInfo } from './api';

function App() {
  const [loading, setLoading] = useState(false);
  const [metadata, setMetadata] = useState(null);
  const [error, setError] = useState(null);

  const handleSearch = async (url) => {
    setLoading(true);
    setError(null);
    setMetadata(null);
    try {
      // Optimistically set metadata for verifying UI if API fails (Dev mode fallback? No, better real implementation)
      // But for robust error handling:
      const data = await getVideoInfo(url);
      setMetadata({ ...data, originalUrl: url });
    } catch (err) {
      console.error(err);
      setError(err?.error || 'Failed to fetch video info. Please check the URL.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20 flex flex-col items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-4xl relative z-10">

        <InputSection onSearch={handleSearch} isLoading={loading} />

        {error && (
          <div className="mt-8 p-4 bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl text-center animate-in fade-in slide-in-from-bottom-2">
            {error}
          </div>
        )}

        {metadata && <PreviewCard metadata={metadata} />}

        {/* Background Decor */}
        <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 rounded-full blur-[120px] opacity-30"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-500/20 rounded-full blur-[120px] opacity-30"></div>
        </div>
      </div>

      <footer className="fixed bottom-4 text-xs text-muted-foreground/50">
        Universal Downloader • YouTube • TikTok • Instagram
      </footer>
    </div>
  );
}

export default App;
