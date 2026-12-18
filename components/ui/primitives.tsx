import * as React from 'react';
import { cn } from '@/lib/utils';

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary: 'bg-[#d8b76a] text-[#141008] hover:bg-[#efd28c] font-semibold',
    outline: 'border border-[#a98749]/70 text-[#d8b76a] hover:bg-[#d8b76a]/10',
    ghost: 'text-[#d4cfc8] hover:text-[#d8b76a] hover:bg-white/5',
    danger: 'bg-red-950/70 border border-red-700/60 text-red-200 hover:bg-red-900/70',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-xs tracking-wide',
    lg: 'px-6 py-3.5 text-sm tracking-wide',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed rounded-sm',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'bg-[#111116] border border-[#28262b] rounded-sm',
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  className,
  tone = 'default',
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: 'default' | 'gold' | 'green' | 'amber' | 'red';
}) {
  const tones = {
    default: 'border-white/15 bg-white/5 text-[#cfc9c0]',
    gold: 'border-[#d8b76a]/50 bg-[#d8b76a]/10 text-[#d8b76a]',
    green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    amber: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    red: 'border-red-500/40 bg-red-500/10 text-red-300',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 text-[10px] uppercase tracking-wider border rounded-sm font-medium',
        tones[tone],
        className
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full bg-[#09090d] border border-[#343138] text-[#f4f0e8] placeholder:text-[#767178] px-3.5 py-2.5 text-sm rounded-sm outline-none focus:border-[#d8b76a] transition-colors',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full bg-[#09090d] border border-[#343138] text-[#f4f0e8] px-3.5 py-2.5 text-sm rounded-sm outline-none focus:border-[#d8b76a] transition-colors',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full bg-[#09090d] border border-[#343138] text-[#f4f0e8] placeholder:text-[#767178] px-3.5 py-2.5 text-sm rounded-sm outline-none focus:border-[#d8b76a] transition-colors',
        className
      )}
      {...props}
    />
  );
}
