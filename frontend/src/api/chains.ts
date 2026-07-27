import { api } from "./axios";

export interface AttackChainStageResponse {
  id: number;
  stage_number: number;
  attack_type?: string;
  timestamp?: string;
  description?: string;
  severity?: string;
}

export interface AttackChainResponse {
  id: number;
  name?: string;
  source_ip?: string;
  target_system?: string;
  username?: string;
  start_time?: string;
  end_time?: string;
  severity?: string;
  risk_score?: number;
  status: string;
  stages: AttackChainStageResponse[];
}

export interface AttackChainListResponse {
  chains: AttackChainResponse[];
  total: number;
}

export const chainsApi = {
  getAttackChains: async (limit: number = 50): Promise<AttackChainListResponse> => {
    const { data } = await api.get<AttackChainListResponse>("/api/attack-chains", {
      params: { limit },
    });
    return data;
  },
};
