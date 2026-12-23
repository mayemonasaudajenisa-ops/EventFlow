import axios from 'axios';

/**
 * Extracts the 11-character YouTube video ID from various YouTube URL formats
 * (standard watch, shortened youtu.be, shorts, embeds, live, or raw ID)
 */
export const extractYouTubeVideoId = (url) => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();

  // If already an 11-character video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./, '').replace(/^m\./, '');

    if (host === 'youtube.com' || host === 'music.youtube.com') {
      if (parsed.searchParams.has('v')) {
        const v = parsed.searchParams.get('v');
        if (/^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      }
      const pathParts = parsed.pathname.split('/').filter(Boolean);
      if (['embed', 'v', 'shorts', 'live'].includes(pathParts[0]) && pathParts[1]) {
        if (/^[a-zA-Z0-9_-]{11}$/.test(pathParts[1])) return pathParts[1];
      }
    }

    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
  } catch {
    // Fall back to regex if URL constructor fails
  }

  const regExp =
    /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = trimmed.match(regExp);
  return match && match[1] ? match[1] : null;
};

/**
 * Formats an ISO 8601 duration (e.g. PT4M13S, PT1H2M10S, PT45S) into human-readable MM:SS or HH:MM:SS
 */
export const formatISO8601Duration = (duration) => {
  if (!duration || typeof duration !== 'string') return '';

  const regex = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/;
  const match = duration.match(regex);
  if (!match) return duration;

  const days = parseInt(match[1] || '0', 10);
  const hours = parseInt(match[2] || '0', 10) + days * 24;
  const minutes = parseInt(match[3] || '0', 10);
  const seconds = parseInt(match[4] || '0', 10);

  const secStr = String(seconds).padStart(2, '0');

  if (hours > 0) {
    const minStr = String(minutes).padStart(2, '0');
    return `${hours}:${minStr}:${secStr}`;
  }

  return `${minutes}:${secStr}`;
};

/**
 * Calls YouTube Data API v3 to fetch snippet and contentDetails for a video
 */
export const fetchYouTubeVideoDetails = async (url) => {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) {
    throw new Error('Invalid YouTube URL or video ID format. Please provide a valid YouTube link.');
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey === 'your_youtube_api_key_here') {
    throw new Error('YouTube API key is missing or not configured. Please set YOUTUBE_API_KEY in your .env file.');
  }

  try {
    const response = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      params: {
        part: 'snippet,contentDetails',
        id: videoId,
        key: apiKey.trim(),
      },
    });

    const items = response.data?.items;
    if (!items || items.length === 0) {
      throw new Error('YouTube video not found. The video may be private, deleted, or the link is invalid.');
    }

    const item = items[0];
    const snippet = item.snippet || {};
    const contentDetails = item.contentDetails || {};

    const thumbnails = snippet.thumbnails || {};
    const thumbnail =
      thumbnails.maxres?.url ||
      thumbnails.standard?.url ||
      thumbnails.high?.url ||
      thumbnails.medium?.url ||
      thumbnails.default?.url ||
      `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

    const duration = formatISO8601Duration(contentDetails.duration || '');

    return {
      videoId,
      title: snippet.title || '',
      thumbnail,
      duration,
    };
  } catch (error) {
    if (error.response?.data?.error?.message) {
      throw new Error(`YouTube API error: ${error.response.data.error.message}`);
    }
    throw error;
  }
};

/**
 * Resolves a list of YouTube links into full video details objects.
 * Accepts an Array, JSON string, or comma-separated string of URLs/IDs.
 */
export const resolveYouTubeVideosFromLinks = async (youtubeLinks, existingVideos = []) => {
  if (youtubeLinks === undefined) {
    return existingVideos;
  }

  let links = [];
  if (Array.isArray(youtubeLinks)) {
    links = youtubeLinks;
  } else if (typeof youtubeLinks === 'string') {
    const trimmed = youtubeLinks.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) links = parsed;
      } catch {
        links = trimmed.split(',').map((s) => s.trim());
      }
    } else if (trimmed) {
      links = trimmed.split(',').map((s) => s.trim());
    }
  }

  links = links
    .map((l) => (typeof l === 'string' ? l.trim() : (l?.url || l?.videoId || '')))
    .filter(Boolean);

  if (links.length === 0) {
    return [];
  }

  const resolved = [];
  for (const link of links) {
    const videoDetails = await fetchYouTubeVideoDetails(link);
    resolved.push(videoDetails);
  }

  return resolved;
};

