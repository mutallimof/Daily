import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The signed-in person's id (kitchen data is shared with the household, some numbers are only yours). */
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => (await supabase.auth.getSession()).data.session?.user.id ?? null,
  staleTime: Infinity,
});
export const useMyId = () => useQuery(meQuery).data ?? null;
