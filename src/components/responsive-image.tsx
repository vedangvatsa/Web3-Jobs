'use client';

import { useEffect, useRef, useState, type ImgHTMLAttributes, type SyntheticEvent } from 'react';
import type { ResponsiveImagePlan } from '@/lib/responsive-images';

type Props = ImgHTMLAttributes<HTMLImageElement> & { src: string; variants?: ResponsiveImagePlan };

export function ResponsiveImage({ src, variants, onError, width, height, ...props }: Props) {
  const [failedVariantFor, setFailedVariantFor] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const plan = failedVariantFor === src ? undefined : variants;
  useEffect(() => {
    const image = imageRef.current;
    if (!image) return;

    const handleMissingPixels = () => {
      if (image.naturalWidth > 0) return;
      if (plan) setFailedVariantFor(src);
      else onError?.(new Event('error') as unknown as SyntheticEvent<HTMLImageElement, Event>);
    };

    if (image.complete) {
      handleMissingPixels();
      return;
    }

    image.addEventListener('load', handleMissingPixels);
    image.addEventListener('error', handleMissingPixels);
    return () => {
      image.removeEventListener('load', handleMissingPixels);
      image.removeEventListener('error', handleMissingPixels);
    };
  }, [src, plan, onError]);
  return (
    <picture className="contents">
      {plan?.avifSrcSet && <source type="image/avif" srcSet={plan.avifSrcSet} sizes={props.sizes} />}
      {plan?.webpSrcSet && <source type="image/webp" srcSet={plan.webpSrcSet} sizes={props.sizes} />}
      <img
        key={`${src}:${plan ? 'variant' : 'original'}`}
        ref={imageRef}
        {...props}
        src={plan?.src || src}
        srcSet={plan?.srcSet}
        width={width ?? plan?.width}
        height={height ?? plan?.height}
        decoding={props.decoding || 'async'}
        onError={event => {
          if (plan) setFailedVariantFor(src);
          else onError?.(event);
        }}
      />
    </picture>
  );
}
