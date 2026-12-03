import React from 'react';
import { Link } from 'react-router-dom';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'cyan' | 'secondary' | 'outline' | 'outline-white' | 'ghost' | 'whatsapp';
  size?: 'sm' | 'md' | 'lg';
  to?: string;
  href?: string;
  external?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  className?: string;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  to,
  href,
  external = false,
  icon,
  iconPosition = 'right',
  fullWidth = false,
  className = '',
  ...props
}) => {
  const sizeClasses = {
    sm: 'px-3.5 py-2 text-sm gap-1.5',
    md: 'px-5 py-2.5 text-[0.9375rem] gap-2',
    lg: 'px-6 py-3 text-base gap-2',
  };

  // Restrained, consistent button styles. "cyan" is kept as an alias of
  // "primary" so existing pages keep working.
  const primary = 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-700 shadow-sm';
  const variantClasses = {
    primary,
    cyan: primary,
    // Neutral button for light backgrounds
    secondary: 'bg-white text-navy-900 border border-slate-300 hover:border-slate-400 hover:bg-slate-50',
    // Outline for light backgrounds
    outline: 'bg-transparent text-navy-900 border border-slate-300 hover:border-brand-600 hover:text-brand-700',
    // Outline for navy / dark backgrounds
    'outline-white': 'bg-transparent text-white border border-white/40 hover:border-white hover:bg-white/10',
    ghost: 'bg-transparent text-brand-600 hover:text-brand-700 hover:bg-brand-50',
    whatsapp: 'bg-[#1f9d55] text-white hover:bg-[#178347] shadow-sm',
  };

  const baseClasses = `inline-flex items-center justify-center rounded-md font-semibold leading-tight cursor-pointer text-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-60 disabled:pointer-events-none ${
    fullWidth ? 'w-full' : ''
  } ${sizeClasses[size]} ${variantClasses[variant]} ${className}`;

  const content = (
    <>
      {icon && iconPosition === 'left' && <span className="flex-shrink-0">{icon}</span>}
      <span>{children}</span>
      {icon && iconPosition === 'right' && <span className="flex-shrink-0">{icon}</span>}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={baseClasses}>
        {content}
      </Link>
    );
  }

  if (href) {
    return (
      <a
        href={href}
        className={baseClasses}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
      >
        {content}
      </a>
    );
  }

  return (
    <button className={baseClasses} {...props}>
      {content}
    </button>
  );
};
