import React, { useState } from 'react';

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  /** Classes for the wrapper that reserves the space (set aspect ratio / height here). */
  wrapperClassName?: string;
  /** Load immediately (use for above-the-fold images only). */
  priority?: boolean;
}

/**
 * Image with a reserved box and a neutral background. If the file fails to
 * load, the broken-image icon and alt text are hidden instead of breaking
 * the layout.
 */
export const SmartImage: React.FC<SmartImageProps> = ({
  wrapperClassName = '',
  className = '',
  priority = false,
  alt = '',
  ...rest
}) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-slate-200 ${wrapperClassName}`}>
      {!failed && (
        <img
          {...rest}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : undefined}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover ${className}`}
        />
      )}
    </div>
  );
};
