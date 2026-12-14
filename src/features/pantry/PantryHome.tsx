import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CookPage } from "@/features/cook/CookPage";
import { cookedQuery } from "@/features/cook/data";
import { householdQuery } from "@/features/social/data";
import { itemsQuery, locationsQuery } from "./data";
import { useSkin } from "@/lib/skins";
import { PantryBoard, type GuideStep } from "./PantryBoard";
import type { PantryItem } from "./model";
import { ItemDialog } from "./ItemDialog";
import { WasteCard } from "./WasteCard";
import { ItemsPage } from "./ItemsPage";
import { PantrySheet } from "./PantrySheet";
import { ReceiptPage } from "./ReceiptPage";
import { SettingsSheet } from "./SettingsSheet";
import type { PantrySearch, Sheet } from "./sheets";

/** The Pantry screen: the setup guide, the kitchen board and one Add bar. Everything else opens as a sheet over it. */
export function PantryHome({ search }: { search: PantrySearch }) {
  const navigate = useNavigate({ from: "/pantry/" });
  const places = useQuery(locationsQuery);
  const allItems = useQuery(itemsQuery);
  const skin = useSkin();
  const cooked = useQuery(cookedQuery);
  const household = useQuery(householdQuery);
  const [dialog, setDialog] = useState<
    | { mode: "add"; place: string | null }
    | { mode: "edit"; item: PantryItem }
    | { mode: "scan" }
    | null
  >(null);

  const go = (next: PantrySearch) => navigate({ search: next });
  const openSheet = (sheet: Sheet) => go({ ...search, sheet });
  const closeSheet = () => go({ ...search, sheet: undefined, section: undefined });

  const steps: GuideStep[] = [
    {
      n: 1,
      label: "Places",
      done: (places.data ?? []).length > 0,
      onClick: () => void go({ ...search, sheet: "settings", section: "layout" }),
    },
    {
      n: 2,
      label: "Add food",
      done: (allItems.data ?? []).length > 0,
      onClick: () => setDialog({ mode: "add", place: null }),
    },
    {
      n: 3,
      label: "Cook",
      done: (cooked.data ?? []).length > 0,
      onClick: () => void openSheet("cook"),
    },
  ];
  const members = household.data?.members ?? [];
  const others = members.filter((m) => !m.me);
  const kitchenName = others.length
    ? `Our kitchen · with ${others.map((m) => (m.nickname ? `@${m.nickname}` : "someone")).join(", ")}`
    : "My kitchen";

  return (
    <div className="space-y-4">
      <PantryBoard
        skin={skin}
        kitchenName={kitchenName}
        locations={places.data ?? []}
        items={allItems.data ?? []}
        steps={steps}
        highlight={search.item ?? null}
        onSearch={() => void openSheet("items")}
        onSettings={() => void openSheet("settings")}
        onCook={() => void openSheet("cook")}
        onPlaces={() => void go({ ...search, sheet: "settings", section: "layout" })}
        onAdd={(place) => setDialog({ mode: "add", place })}
        onReceipt={() => void openSheet("receipt")}
        onBarcode={() => setDialog({ mode: "scan" })}
        onItem={(item) => setDialog({ mode: "edit", item })}
        onAll={() => void openSheet("items")}
      />
      <WasteCard skin={skin} />

      {search.sheet === "receipt" && (
        <PantrySheet title="Add receipt" onClose={() => void closeSheet()}>
          <ReceiptPage />
        </PantrySheet>
      )}
      {search.sheet === "cook" && (
        <PantrySheet title="Cook" onClose={() => void closeSheet()}>
          <CookPage initialView={search.view} />
        </PantrySheet>
      )}
      {search.sheet === "items" && (
        <PantrySheet title="All items" onClose={() => void closeSheet()}>
          <ItemsPage initialQuery={search.q ?? ""} />
        </PantrySheet>
      )}
      {search.sheet === "settings" && (
        <SettingsSheet
          section={search.section}
          onSection={(section) => void go({ ...search, section })}
          onClose={() => void closeSheet()}
        />
      )}
      {dialog && places.data && (
        <ItemDialog
          locations={places.data}
          item={dialog.mode === "edit" ? dialog.item : undefined}
          defaultLocationId={dialog.mode === "add" ? (dialog.place ?? "") : ""}
          startScanning={dialog.mode === "scan"}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
