import { cn } from "@/lib/utils";
import { tintFor } from "./tint";
import type { Photo } from "./photo";

/**
 * The picture of a recipe: its photo when there is one, else a colour block with the first letter. `credit` shows the
 * photographer's link on top (leave it off inside a tappable card; the detail view shows it).
 */
export function RecipePhoto({ title, photo, className, credit = true }: { title: string; photo: Photo | null; className?: string; credit?: boolean }) {
  if (!photo) {
    return (
      <div className={cn("flex items-end overflow-hidden px-4 pb-2 font-heading text-7xl leading-none text-foreground/80", tintFor(title), className)} aria-hidden="true">
        {title.trim().charAt(0).toUpperCase() || "·"}
      </div>
    );
  }
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      <img src={photo.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 ease-out-soft group-hover:scale-105" />
      {credit && (
        <a
          href={photo.link}
          target="_blank"
          rel="noreferrer noopener"
          className="absolute bottom-1.5 right-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur"
        >
          {photo.credit ? `${photo.credit} / Unsplash` : "Unsplash"}
        </a>
      )}
    </div>
  );
}
