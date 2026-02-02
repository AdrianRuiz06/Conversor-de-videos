import React, { useState } from 'react';
import { Search, Loader2, Link } from 'lucide-react';

const InputSection = ({ onSearch, isLoading }) => {
    const [url, setUrl] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (url.trim()) {
            onSearch(url);
        }
    };

    const handlePaste = async () => {
        try {
            const text = await navigator.clipboard.readText();
            setUrl(text);
        } catch (err) {
            console.error('Failed to read clipboard', err);
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto text-center space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="space-y-4">
                <h1 className="text-5xl font-extrabold tracking-tight lg:text-6xl bg-clip-text text-transparent bg-gradient-to-r from-primary via-blue-400 to-purple-500 pb-2">
                    Universal Downloader
                </h1>
                <p className="text-muted-foreground text-lg">
                    Convert & Download from YouTube, TikTok, Instagram (Reels/Stories)
                </p>
            </div>

            <form onSubmit={handleSubmit} className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-primary to-purple-600 rounded-full blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
                <div className="relative flex items-center bg-background border border-input rounded-full p-2 shadow-2xl ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
                    <span className="pl-4 text-muted-foreground">
                        <Link className="w-5 h-5" />
                    </span>
                    <input
                        type="text"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="Paste video URL here..."
                        className="flex-1 bg-transparent border-none focus:ring-0 px-4 py-2 text-lg outline-none placeholder:text-muted-foreground/50"
                        disabled={isLoading}
                    />
                    <div className="flex items-center gap-2 pr-2">
                        {/* Paste Button */}
                        <button
                            type="button"
                            onClick={handlePaste}
                            className="p-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors hidden sm:block"
                        >
                            Paste
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-6 py-3 font-semibold transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                            {isLoading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    <span>Convert</span>
                                    <Search className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default InputSection;
