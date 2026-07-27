import { useQuery } from "@tanstack/react-query";
import { chainsApi } from "@/api/chains";

export const useAttackChains = (limit: number = 50) => {
  return useQuery({
    queryKey: ["attackChains", limit],
    queryFn: () => chainsApi.getAttackChains(limit),
    refetchInterval: 30000, // Refresh every 30 seconds
  });
};
