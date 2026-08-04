import type { ButtonHTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../utils/cn'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md border font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-55',
  {
    variants: {
      variant: {
        primary:
          'border-[#22C55E]/60 bg-[#22C55E] text-[#0F172A] hover:bg-[#86EFAC] focus-visible:outline-[#22C55E]',
        secondary:
          'border-slate-500/25 bg-[#1E293B] text-[#F8FAFC] hover:border-slate-400/40 hover:bg-slate-700/70 focus-visible:outline-[#3B82F6]',
        danger:
          'border-[#EF4444]/50 bg-[#EF4444]/14 text-[#FCA5A5] hover:bg-[#EF4444]/22 focus-visible:outline-[#EF4444]',
        ghost:
          'border-transparent bg-transparent text-slate-300 hover:bg-slate-700/50 hover:text-white focus-visible:outline-[#3B82F6]',
      },
      size: {
        sm: 'h-9 px-3 text-sm',
        md: 'h-10 px-4 text-sm',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'md',
    },
  },
)

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      type="button"
      {...props}
    />
  )
}
