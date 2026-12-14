// Accepts youtube.com/watch?v=, /shorts/, /embed/ and youtu.be links; captures the video id.
export const YOUTUBE_URL = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/

export const youtubeId = (url: string) => url.match(YOUTUBE_URL)?.[1] ?? ''
