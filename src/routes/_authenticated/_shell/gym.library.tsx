import { createFileRoute } from "@tanstack/react-router";
import { ExerciseBrowser } from "@/features/gym/ExerciseBrowser";
import { useSkin } from "@/lib/skins";

export const Route = createFileRoute("/_authenticated/_shell/gym/library")({
  head: () => ({ meta: [{ title: "Exercise library — Lifeplan" }] }),
  component: LibraryPage,
});

/** The head of the library in each style, then the same browser for all. */
function LibraryPage() {
  const skin = useSkin();
  return (
    <div className="space-y-4">
      {skin === "widgets" ? (
        <div
          className="relative h-36 overflow-hidden rounded-[28px] p-5"
          style={{ background: "#FFB8D7", color: "#3a1426" }}
        >
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">
            Library
          </div>
          <div className="mt-1 font-heading text-5xl uppercase leading-[0.85]">
            Every
            <br />
            move
          </div>
          <img
            src="/art/clay/dumbbell.svg"
            alt=""
            className="skin-bob absolute -right-2 top-6 h-28 w-44 object-contain"
          />
        </div>
      ) : skin === "voxel" ? (
        <div className="flex items-center gap-3 rounded-2xl border-[1.5px] border-border bg-card p-3">
          <div className="flex -space-x-3">
            {["barbell", "dumbbell", "kettle"].map((k) => (
              <img key={k} src={`/art/vox/${k}.svg`} alt="" className="h-14 w-14" />
            ))}
          </div>
          <div>
            <div className="px-font text-2xl leading-none">Armory</div>
            <div className="text-xs text-muted-foreground">Every move you can equip</div>
          </div>
        </div>
      ) : skin === "studio" ? (
        <div className="flex items-start gap-2">
          <h1 className="text-5xl">Moves</h1>
          <span className="mt-1 text-xs uppercase tracking-wider">A–Z</span>
        </div>
      ) : (
        <h1 className="text-[1.75rem] leading-tight">Library</h1>
      )}
      <ExerciseBrowser bodyFilter />
    </div>
  );
}
