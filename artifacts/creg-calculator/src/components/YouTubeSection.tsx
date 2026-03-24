import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';

function decodeHtml(html: string): string {
  const map: Record<string, string> = {
    '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"',
    '&#39;': "'", '&#x27;': "'", '&apos;': "'", '&nbsp;': ' ',
  };
  return html
    .replace(/&[#\w]+;/g, entity => map[entity] ?? entity)
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

interface Video {
  videoId: string;
  title: string;
  thumbnail: string;
  publishedAt: string;
}

export function YouTubeSection() {
  const { user } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [loaded, setLoaded] = useState(false);

  const isAgent = user?.userType === 'agent' || user?.userType === 'admin';

  useEffect(() => {
    if (isAgent) return;
    fetch('/api/youtube/latest')
      .then(r => r.ok ? r.json() : { videos: [] })
      .then(d => { setVideos(d.videos ?? []); setLoaded(true); })
      .catch(() => setLoaded(true));
  }, [isAgent]);

  if (isAgent || !loaded || videos.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <h2 className="font-display text-2xl font-bold text-primary mb-6 text-center" style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: '24px' }}>
        Latest from Our YouTube Channel
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {videos.map((v, i) => (
          <a
            key={v.videoId}
            href={`https://www.youtube.com/watch?v=${v.videoId}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`group block rounded-2xl overflow-hidden bg-white border border-border shadow-sm hover:shadow-md transition-all duration-300 ${i > 0 ? 'hidden md:block' : ''}`}
            style={{ transform: 'scale(1)', transition: 'transform 0.3s ease, box-shadow 0.3s ease' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1.02)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1)'; }}
          >
            <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
              <img
                src={v.thumbnail}
                alt={v.title}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 shadow-lg">
                  <svg viewBox="0 0 24 24" fill="white" className="h-5 w-5 ml-0.5">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="p-4">
              <p className="text-sm font-medium text-primary leading-snug line-clamp-2" style={{ fontFamily: "'Poppins', Arial, sans-serif", display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {decodeHtml(v.title)}
              </p>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
