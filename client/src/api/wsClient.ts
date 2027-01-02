import { getStoredAuthToken } from './http';
import type { WsClientMsg, WsServerMsg } from '../../../shared/types';

type Listener = (msg: WsServerMsg) => void;

class WsClient {
  private ws: WebSocket | null = null;
  private charId: string | null = null;
  private listeners = new Set<Listener>();
  private reconnectTimer: number | null = null;
  public connected = false;

  connect(charId: string): void {
    this.charId = charId;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'auth', charId, token: getStoredAuthToken() });
      }
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      if (this.charId) {
        this.send({ type: 'auth', charId: this.charId, token: getStoredAuthToken() });
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as WsServerMsg;
        for (const fn of this.listeners) fn(msg);
      } catch {
        // ignore malformed message
      }
    };

    ws.onclose = () => {
      this.connected = false;
      this.ws = null;
      if (this.charId && !this.reconnectTimer) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          if (this.charId) this.connect(this.charId);
        }, 2000);
      }
    };
  }

  disconnect(): void {
    this.charId = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }

  send(msg: WsClientMsg): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const wsClient = new WsClient();
