import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';

// Pills: primary is solid ink, secondary an outline. Ghost is an underlined link with a button's height.
const VARIANTS: Record<Variant, string> = {
  primary: 'rounded-full bg-ink px-5 text-bg hover:opacity-85',
  secondary: 'rounded-full border border-ink-muted px-5 text-ink hover:border-ink hover:bg-surface',
  ghost: 'underline decoration-1 underline-offset-[0.3em] text-ink',
};

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 font-medium no-underline [text-box:trim-both_cap_alphabetic]';

interface ButtonLinkProps extends Omit<ComponentProps<'a'>, 'href'> {
  href: string;
  variant?: Variant;
  children: ReactNode;
}

/** A link styled as a button: internal paths use next/link, everything else a plain anchor. */
export function ButtonLink({
  href,
  variant = 'secondary',
  className = '',
  ...rest
}: ButtonLinkProps) {
  const classes = `${BASE} ${VARIANTS[variant]} ${className}`;
  const internal = href.startsWith('/') && !rest.download && !/\.(pdf)$/.test(href);
  return internal ? (
    <Link href={href} className={classes} {...rest} />
  ) : (
    <a href={href} className={classes} {...rest} />
  );
}

interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant;
}

export function Button({
  variant = 'secondary',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return <button type={type} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest} />;
}
