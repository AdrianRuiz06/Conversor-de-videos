import React, { useState } from 'react';
import { Download, Music, Video, Smartphone } from 'lucide-react';
import { getDownloadUrl } from '../api';

const PreviewCard = ({ metadata }) => {
    const [downloading, setDownloading] = useState(false);

    const handleDownload = (format) => {
        setDownloading(true);
        // Force file download
        window.location.href = getDownloadUrl(metadata.originalUrl, format);
        setTimeout(() => setDownloading(false), 2000); // Reset state
    };

    return (
        <div className="w-full max-w-2xl mx-auto mt-12 animate-in fade-in zoom-in duration-500">
            <div className="bg-card/50 backdrop-blur-xl border border-border/50 rounded-3xl overflow-hidden shadow-2xl">
                <div className="grid md:grid-cols-2 gap-6 p-6">
                    {/* Thumbnail */}
                    <div className="relative aspect-video md:aspect-square rounded-2xl overflow-hidden shadow-lg group">
                        <img
                            src={metadata.thumbnail}
                            alt={metadata.title}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="text-white font-bold">{metadata.platform}</span>
                        </div>
                    </div>

                    {/* Metadata & Actions */}
                    <div className="flex flex-col justify-between space-y-4">
                        <div>
                            <h2 className="text-xl font-bold line-clamp-2 md:line-clamp-3 leading-tight">
                                {metadata.title}
                            </h2>
                            <p className="text-muted-foreground mt-2 text-sm flex items-center gap-2">
                                <span>Duration: {metadata.duration ? new Date(metadata.duration * 1000).toISOString().substr(11, 8) : 'N/A'}</span>
                            </p>
                        </div>

                        <div className="space-y-3">
                            <button
                                onClick={() => handleDownload('mp3')}
                                className="w-full flex items-center justify-center gap-3 bg-secondary/20 hover:bg-secondary/40 text-foreground border border-white/10 p-3 rounded-xl transition-all hover:scale-[1.02] active:scale-95"
                            >
                                <div className="p-2 bg-purple-500/20 rounded-lg text-purple-400">
                                    <Music className="w-5 h-5" />
                                </div>
                                <div className="flex-1 text-left">
                                    <div className="font-semibold">Download MP3</div>
                                    <div className="text-xs text-muted-foreground">Audio Only</div>
                                </div>
                                <Download className="w-5 h-5 opacity-50" />
                            </button>

                            <button
                                onClick={() => handleDownload('mp4')}
                                className="w-full flex items-center justify-center gap-3 bg-secondary/20 hover:bg-secondary/40 text-foreground border border-white/10 p-3 rounded-xl transition-all hover:scale-[1.02] active:scale-95"
                            >
                                <div className="p-2 bg-blue-500/20 rounded-lg text-blue-400">
                                    <Video className="w-5 h-5" />
                                </div>
                                <div className="flex-1 text-left">
                                    <div className="font-semibold">Download MP4</div>
                                    <div className="text-xs text-muted-foreground">Highest Quality Video</div>
                                </div>
                                <Download className="w-5 h-5 opacity-50" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PreviewCard;
