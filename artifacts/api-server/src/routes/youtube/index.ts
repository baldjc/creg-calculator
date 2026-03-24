import { Router, type IRouter } from "express";
import { logger } from "../../lib/logger";

const router: IRouter = Router();

interface VideoItem {
  videoId: string;
  title: string;
  thumbnail: string;
  publishedAt: string;
}

let videosCache: { videos: VideoItem[]; fetchedAt: number } | null = null;
let resolvedChannelId: string | null = null;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

async function resolveChannelId(apiKey: string, raw: string): Promise<string | null> {
  if (!raw.startsWith("@")) return raw;

  const handle = raw.slice(1);
  const url = `https://www.googleapis.com/youtube/v3/channels?part=id&forHandle=${encodeURIComponent(handle)}&key=${encodeURIComponent(apiKey)}`;
  logger.info({ url: url.replace(apiKey, "***"), handle }, "Resolving YouTube handle to channel ID");

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    logger.warn({ status: res.status, body: text }, "YouTube handle resolution failed");
    return null;
  }
  const data = await res.json() as { items?: { id: string }[] };
  const channelId = data.items?.[0]?.id ?? null;
  logger.info({ handle, channelId }, "Resolved YouTube channel ID");
  return channelId;
}

async function fetchLatestVideos(): Promise<VideoItem[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  const channelRaw = process.env.YOUTUBE_CHANNEL_ID;

  if (!apiKey || !channelRaw) {
    logger.warn("YOUTUBE_API_KEY or YOUTUBE_CHANNEL_ID not set — skipping fetch");
    return [];
  }

  if (!resolvedChannelId) {
    resolvedChannelId = await resolveChannelId(apiKey, channelRaw);
  }

  if (!resolvedChannelId) return [];

  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${encodeURIComponent(resolvedChannelId)}&order=date&maxResults=3&type=video&key=${encodeURIComponent(apiKey)}`;
  logger.info({ url: url.replace(apiKey, "***") }, "Fetching YouTube latest videos");

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    logger.warn({ status: res.status, body: text }, "YouTube search API failed");
    return [];
  }

  const data = await res.json() as {
    items?: {
      id: { videoId: string };
      snippet: {
        title: string;
        publishedAt: string;
        thumbnails: { medium?: { url: string }; default?: { url: string } };
      };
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
    if (videosCache && now - videosCache.fetchedAt < CACHE_TTL_MS) {
      res.json({ videos: videosCache.videos });
      return;
    }

    const videos = await fetchLatestVideos();
    videosCache = { videos, fetchedAt: now };
    res.json({ videos });
  } catch (err) {
    logger.error({ err }, "YouTube latest videos error");
    res.json({ videos: [] });
  }
});

export default router;
