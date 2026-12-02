type ArtPairProps = {
  art: string;
  light: string;
  dark: string;
  width: number;
  height: number;
  className?: string;
};

// SMIL lives inside the img document, so the page's compositor audit never sees these animations.
export function ArtPair({ art, light, dark, width, height, className }: ArtPairProps) {
  return (
    <span
      data-art={art}
      aria-hidden="true"
      className={`art-pair${className ? ` ${className}` : ''}`}
    >
      <img
        className="art-light"
        src={light}
        alt=""
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
      />
      <img
        className="art-dark"
        src={dark}
        alt=""
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
      />
    </span>
  );
}
