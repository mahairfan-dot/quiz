import { config } from './config.js';

type RealtimeEvent = {
  type: string;
  eventId: string;
  roomId: string;
  serverTime: string;
  payload: Record<string, unknown>;
};

export async function publishRoomEvent(roomId: string, event: RealtimeEvent) {
  if (!config.centrifugoApiKey) return;

  const response = await fetch(config.centrifugoApiUrl, {
    method: 'POST',
    headers: {
      Authorization: `apikey ${config.centrifugoApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      method: 'publish',
      params: {
        channel: `kuruquiz.room.${roomId}`,
        data: event
      }
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Centrifugo publish failed: ${response.status} ${body}`);
  }
}
