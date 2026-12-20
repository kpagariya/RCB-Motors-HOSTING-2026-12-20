import { Moon, Sun } from "lucide-react";
import { Button } from "../ui/Button";
import { useTheme } from "./useTheme";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="relative overflow-hidden text-foreground/70 hover:text-gold"
    >
      <Sun
        aria-hidden="true"
        className={`absolute h-[1.15rem] w-[1.15rem] transition-[transform,opacity] duration-300 motion-reduce:transition-none ${
          isDark ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"
        }`}
      />
      <Moon
        aria-hidden="true"
        className={`absolute h-[1.15rem] w-[1.15rem] transition-[transform,opacity] duration-300 motion-reduce:transition-none ${
          isDark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"
        }`}
      />
    </Button>
  );
}
