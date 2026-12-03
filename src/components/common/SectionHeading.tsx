import React from 'react';

interface SectionHeadingProps {
  /** Small label above the title (rendered as a quiet eyebrow, not a pill). */
  badge?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center' | 'right';
  /** "dark" = heading sits on a navy background. */
  theme?: 'light' | 'dark';
  /** Use "h1" for the main heading of a page. */
  as?: 'h1' | 'h2';
  className?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
  badge,
  title,
  subtitle,
  align = 'left',
  theme = 'light',
  as = 'h2',
  className = '',
}) => {
  const isDark = theme === 'dark';
  const alignmentClass =
    align === 'center'
      ? 'text-center mx-auto items-center'
      : align === 'right'
      ? 'text-right ml-auto items-end'
      : 'text-left items-start';
  const Heading = as;

  return (
    <div className={`flex flex-col max-w-2xl ${alignmentClass} ${className}`}>
      {badge && (
        <span className={`eyebrow mb-3 ${isDark ? 'text-accent-300' : ''}`}>{badge}</span>
      )}
      <Heading
        className={`${
          as === 'h1' ? 'text-3xl sm:text-4xl lg:text-[2.75rem]' : 'text-2xl sm:text-3xl lg:text-[2.125rem]'
        } font-semibold leading-tight ${isDark ? 'text-white' : 'text-navy-900'}`}
      >
        {title}
      </Heading>
      {subtitle && (
        <p className={`mt-4 text-base sm:text-lg leading-relaxed ${isDark ? 'text-slate-300' : 'text-ink-muted'}`}>
          {subtitle}
        </p>
      )}
    </div>
  );
};
