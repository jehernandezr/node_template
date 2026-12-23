/** Protocol a live encoder pushes with: RTMP for OBS and most software, SRT for contribution over lossy links. */
export enum IngestProtocol {
  Rtmp = 'rtmp',
  Srt = 'srt',
}
