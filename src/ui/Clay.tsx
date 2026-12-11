import type { ButtonHTMLAttributes, ComponentProps, HTMLAttributes } from 'react';
import { cx } from './cx';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('clay relative bg-surface p-5', className)} {...rest} />;
}

type Variant = 'primary' | 'orange' | 'pink' | 'blue' | 'yellow' | 'green' | 'red' | 'soft';
type Size = 'sm' | 'md' | 'lg';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary',
  orange: 'bg-orange text-night',
  pink: 'bg-pink text-night',
  yellow: 'bg-yellow text-night',
  blue: 'bg-blue text-on-blue',
  green: 'bg-green text-on-green',
  red: 'bg-red text-on-red',
  soft: 'bg-surface text-ink',
};

const SIZE: Record<Size, string> = {
  sm: 'min-h-11 px-4 text-sm',
  md: 'min-h-12 px-5 text-base',
  lg: 'min-h-14 px-7 text-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type={type}
      className={cx(
        'clay clay-press inline-flex select-none items-center justify-center gap-2 font-extrabold',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    />
  );
}

export function Chip({
  selected,
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-11 select-none items-center justify-center rounded-full px-4 text-sm font-extrabold',
        'transition-[colors,transform] hover:-translate-y-0.5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50',
        selected
          ? 'bg-primary text-on-primary shadow-[inset_0_-3px_6px_rgb(0_0_0/0.15)]'
          : 'bg-surface-2 text-ink',
        className,
      )}
      {...rest}
      aria-pressed={selected}
    />
  );
}

const TONE = {
  primary: 'bg-primary',
  orange: 'bg-orange',
  pink: 'bg-pink',
  green: 'bg-green',
} as const;

export function ProgressBar({
  value,
  max,
  label,
  tone = 'primary',
  className,
}: {
  value: number;
  max: number;
  label: string;
  tone?: keyof typeof TONE;
  className?: string;
}) {
  const safeMax = Math.max(0, max);
  const now = Math.min(Math.max(value, 0), safeMax);
  const pct = safeMax === 0 ? 0 : (now / safeMax) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={now}
      className={cx('clay-inset h-3 w-full overflow-hidden bg-surface-2', className)}
    >
      <div
        className={cx('bar-grow h-full rounded-full transition-[width] duration-300', TONE[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
