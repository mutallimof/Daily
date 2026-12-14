import { useState } from "react";
import { CalendarDays, NotebookText, Salad, ShoppingCart, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSkin } from "@/lib/skins";
import { CookHero } from "@/features/skins/CookHero";
import { ChatTab } from "./ChatTab";
import { Link } from "@tanstack/react-router";
import { FoodLog } from "@/features/food/FoodLog";
import { PlanTab } from "./PlanTab";
import { RecipesTab } from "./RecipesTab";
import { ShoppingTab } from "./ShoppingTab";

const VIEWS = [
  { id: "plan", label: "Plan", icon: CalendarDays },
  { id: "recipes", label: "Recipes", icon: NotebookText },
  { id: "chat", label: "Ask AI", icon: Sparkles },
  { id: "shopping", label: "Shopping", icon: ShoppingCart },
  { id: "nutrition", label: "Food log", icon: Salad },
] as const;

type View = (typeof VIEWS)[number]["id"];

export function CookPage({ initialView }: { initialView?: View | undefined } = {}) {
  const [view, setView] = useState<View>(initialView ?? "plan");
  const skin = useSkin();
  return (
    // The tabs sit at the bottom, where the dock is on other screens, so a thumb reaches them.
    <div className="flex min-h-[calc(100dvh-6.5rem)] flex-col gap-4">
      <div className="flex flex-1 flex-col">
        {view === "plan" && (
          <div className="mb-5">
            <CookHero skin={skin} onOpen={() => setView("recipes")} />
          </div>
        )}
        {view === "plan" && <PlanTab />}
        {view === "recipes" && <RecipesTab />}
        {view === "chat" && <ChatTab />}
        {view === "shopping" && <ShoppingTab />}
        {view === "nutrition" && (
          <div className="space-y-4">
            <FoodLog />
            <Link
              to="/pantry"
              search={{ sheet: "settings", section: "nutrition" }}
              className="block min-h-11 py-3 text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
            >
              Edit the nutrition table
            </Link>
          </div>
        )}
      </div>
      <div
        role="tablist"
        aria-label="Cook"
        className="sticky bottom-2 z-20 grid h-16 grid-cols-5 rounded-full border bg-card/95 px-1.5 shadow-pop backdrop-blur"
      >
        {VIEWS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            className={cn(
              "group flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              view === id && "font-semibold text-foreground",
            )}
            onClick={() => setView(id)}
          >
            <span
              className={cn(
                "flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-200 ease-out-soft group-active:scale-95",
                view === id && "bg-primary text-primary-foreground",
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={view === id ? 2.4 : 2} aria-hidden="true" />
            </span>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
