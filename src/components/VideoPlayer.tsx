// "use client";

// import { useEffect, useRef } from "react";
// import { attachPackedHlsPlayer } from "./hls-segment-loader";

// interface VideoPlayerProps {
//   /** Đường dẫn tới master.m3u8 hoặc playlist.m3u8 */
//   src: string;
// }

// export function VideoPlayer({ src }: VideoPlayerProps) {
//   const videoRef = useRef<HTMLVideoElement>(null);

//   useEffect(() => {
//     const video = videoRef.current;
//     if (!video || !src) return;

//     let hls: ReturnType<typeof attachPackedHlsPlayer> | null = null;
//     try {
//       hls = attachPackedHlsPlayer(video, src);
//     } catch (err) {
//       console.error("[VideoPlayer]", err);
//     }

//     return () => {
//       hls?.destroy();
//     };
//   }, [src]);

//   return (
//     <video
//       ref={videoRef}
//       controls
//       playsInline
//       preload="auto"

//       style={{ width: "100%" }}
//     />
//   );
// }
"use client";

import { useEffect, useRef } from "react";
import { attachPackedHlsPlayer } from "./hls-segment-loader";

interface VideoPlayerProps {
  src: string;
}

export function VideoPlayer({ src }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    let hls: ReturnType<typeof attachPackedHlsPlayer> | null = null;
    try {
      hls = attachPackedHlsPlayer(video, src);
    } catch (err) {
      console.error("[VideoPlayer]", err);
    }

    return () => {
      hls?.destroy();
    };
  }, [src]);

  return (
    <video
      ref={videoRef}
      controls
      playsInline
      preload="auto"
      style={{ width: "100%" }}
    />
  );
}