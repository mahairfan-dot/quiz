import { Centrifuge } from 'centrifuge';
import { apiRequest } from './api.ts';
import { getAuthToken } from './auth.ts';

const DEFAULT_CENTRIFUGO_WS_URL = '/connection/websocket';

function resolveCentrifugoWsUrl() {
  const configuredUrl =
    (import.meta.env.VITE_CENTRIFUGO_WS_URL as string | undefined) ||
    DEFAULT_CENTRIFUGO_WS_URL;

  if (typeof window !== 'undefined' && configuredUrl.startsWith('/')) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}${configuredUrl}`;
  }

  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && configuredUrl.startsWith('ws://')) {
    return `wss://${window.location.host}/connection/websocket`;
  }

  return configuredUrl;
}

export const CENTRIFUGO_WS_URL = resolveCentrifugoWsUrl();

export type RealtimeRoomEvent = {
  type: string;
  eventId: string;
  roomId: string;
  serverTime: string;
  payload: Record<string, unknown>;
};

export async function subscribeToRoom(options: {
  roomId: string;
  user: string;
  playerToken?: string;
  onEvent: (event: RealtimeRoomEvent) => void;
  onError?: (error: unknown) => void;
}) {
  const tokenResult = await apiRequest<{ token: string; channels: string[] }>('/realtime/token', {
    method: 'POST',
    token: options.playerToken ? null : getAuthToken(),
    body: {
      user: options.user,
      roomId: options.roomId,
      playerToken: options.playerToken
    }
  });

  const centrifuge = new Centrifuge(CENTRIFUGO_WS_URL, {
    token: tokenResult.token
  });
  const subscriptions = tokenResult.channels.map((channel) => {
    const subscription = centrifuge.newSubscription(channel);
    subscription.on('publication', (ctx) => {
      options.onEvent(ctx.data as RealtimeRoomEvent);
    });
    subscription.on('error', (ctx) => {
      options.onError?.(ctx);
    });
    subscription.subscribe();
    return subscription;
  });

  centrifuge.on('publication', (ctx) => {
    if (!tokenResult.channels.includes(ctx.channel)) return;
    options.onEvent(ctx.data as RealtimeRoomEvent);
  });
  centrifuge.on('error', (ctx) => {
    options.onError?.(ctx);
  });

  centrifuge.connect();

  return () => {
    subscriptions.forEach((subscription) => subscription.unsubscribe());
    centrifuge.disconnect();
  };
}
