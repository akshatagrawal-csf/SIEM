import { useEventStreamContext } from "@/context/EventStreamContext";

export type { WebSocketConnectionState, StreamSecurityEvent } from "@/context/EventStreamContext";

export const useEventStream = () => {
  return useEventStreamContext();
};
