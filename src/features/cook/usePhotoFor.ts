import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { Photo } from "./photo";
import { findRecipePhoto } from "./photo.functions";

/**
 * A photo for a dish that is not saved yet (an AI idea in the chat). Looked up once per title and kept in memory;
 * nothing is stored. Null while loading, when nothing is found, or when no key is set.
 */
export function usePhotoFor(title: string): Photo | null {
  const find = useServerFn(findRecipePhoto);
  const q = useQuery({
    queryKey: ["cook", "photo-for", title.trim().toLowerCase()],
    queryFn: async () => {
      const a = await find({ data: { title } });
      return a.status === "found" ? a.photo : null;
    },
    enabled: title.trim().length > 0,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
    retry: false,
  });
  return q.data ?? null;
}
