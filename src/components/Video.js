import { useEffect, useRef } from 'react';

// Browsers only allow autoplay when the video is muted. An autoplaying video plays while it's on screen, so one
// far down a page starts from the beginning when the reader gets to it.
function Video({ src, poster, caption, width, autoPlay = false, loop = false }) {
  const ref = useRef(null);
  const style = width ? { maxWidth: width } : undefined;

  useEffect(() => {
    const video = ref.current;
    if (!autoPlay || !video) return undefined;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.5 }
    );
    watch.observe(video);
    return () => watch.disconnect();
  }, [autoPlay]);

  return (
    <figure className="figure figure-center" style={style}>
      <video
        ref={ref}
        src={src}
        poster={poster}
        controls
        playsInline
        preload="metadata"
        loop={loop}
        muted={autoPlay}
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export default Video;
