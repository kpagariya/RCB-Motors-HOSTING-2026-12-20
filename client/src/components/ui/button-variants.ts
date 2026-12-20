import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "group/btn inline-flex min-h-11 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-[transform,background-color,border-color,color,box-shadow,filter] duration-200 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100",
  {
    variants: {
      variant: {
        primary:
          "bg-[linear-gradient(135deg,#f1d98a_0%,#d4a93c_48%,#c49a2b_100%)] text-[#17130a] shadow-glow hover:shadow-glow-strong hover:brightness-[1.06] active:brightness-100",
        secondary:
          "border border-line/15 bg-foreground/[0.035] text-foreground hover:border-gold/40 hover:bg-foreground/[0.065]",
        outline:
          "border border-gold/45 text-gold hover:border-gold/70 hover:bg-gold/10",
        ghost:
          "text-foreground/75 hover:bg-foreground/[0.06] hover:text-foreground",
        link: "h-auto rounded-none p-0 text-gold underline-offset-4 hover:underline"
      },
      size: {
        sm: "h-11 px-5 text-[0.82rem]",
        md: "h-11 px-6",
        lg: "h-[3.25rem] px-7 text-[0.95rem]",
        icon: "h-11 w-11"
      }
    },
    defaultVariants: {
      variant: "primary",
      size: "md"
    }
  }
);
