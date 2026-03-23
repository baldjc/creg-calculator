import { Router, type IRouter } from "express";
import { logger } from "../../lib/logger";

const router: IRouter = Router();

interface VideoItem {
  videoId: string;
  title: string;
  thumbnail: string;
  publishedAt: string;
}

let cache: { videos: VideoItem[]; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

async function fetchLatestVideos(): Promise<VideoItem[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  const channelId = process.env.YOUTUBE_CHANNEL_ID;

  if (!apiKey || !channelId) {
    logger.warn("YOUTUBE_API_KEY or YOUTUBE_CHANNEL_ID not set — skipping fetch");
    return [];
  }

  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${encodeURIComponent(channelId)}&order=date&maxResults=3&type=video&key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    logger.warn({ status: res.status, body: text }, "YouTube API request failed");
    return [];
  }

  const data = await res.json() as {
    items?: {
      id: { videoId: string };
      snippet: { title: string; publishedAt: string; thumbnails: { medium?: { url: string }; default?: { url: string } } };
    }[];
  };

  return (data.items ?? []).map(item => ({
    videoId: item.id.videoId,
    title: item.snippet.title,
    thumbnail: item.snippet.thumbnails.medium?.url ?? item.snippet.thumbnails.default?.url ?? "",
    publishedAt: item.snippet.publishedAt,
  }));
}

router.get("/youtube/latest", async (_req, res): Promise<void> => {
  try {
    const now = Date.now();
    if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
      res.json({ videos: cache.videos });
      return;
    }

    const videos = await fetchLatestVideos();
    cache = { videos, fetchedAt: now };
    res.json({ videos });
  } catch (err) {
    logger.error({ err }, "YouTube latest videos error");
    res.json({ videos: [] });
  }
});

export default router;
