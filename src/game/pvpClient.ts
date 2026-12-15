import { BOT_OPPONENTS } from './constants';
import type { OpponentProfile, TrackId } from './types';

export interface MatchFoundResult {
  roomId: string;
  trackId: TrackId;
  role: 'host' | 'guest';
  opponent: OpponentProfile;
  isHuman: boolean;
}

export interface RemoteRaceState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  nitroActive: boolean;
  totalProgress: number;
  finished: boolean;
  finishTimeSec: number;
}

export interface IncomingFriendInvite {
  code: string;
  trackId: TrackId;
  from: OpponentProfile;
}

export class PvPClient {
  private ws: WebSocket | null = null;
  private connectingPromise: Promise<WebSocket | null> | null = null;
  private fallbackTimer: number | null = null;
  private countdownInterval: number | null = null;

  private onRemoteState?: (state: RemoteRaceState) => void;
  private onOpponentLeft?: () => void;
  private onMatchedListener?: (result: MatchFoundResult) => void;
  private onRoomCreatedListener?: (data: { code: string; trackId: TrackId; online?: boolean }) => void;
  private onRoomErrorListener?: (message: string) => void;
  private onFriendsStatusListener?: (onlineCodes: string[]) => void;
  private onIncomingInviteListener?: (invite: IncomingFriendInvite) => void;
  private lookupResolvers = new Map<string, (res: { online: boolean; profile?: OpponentProfile }) => void>();

  public setCallbacks(callbacks: {
    onRemoteState?: (state: RemoteRaceState) => void;
    onOpponentLeft?: () => void;
    onIncomingInvite?: (invite: IncomingFriendInvite) => void;
  }): void {
    if (callbacks.onRemoteState !== undefined) this.onRemoteState = callbacks.onRemoteState;
    if (callbacks.onOpponentLeft !== undefined) this.onOpponentLeft = callbacks.onOpponentLeft;
    if (callbacks.onIncomingInvite !== undefined) this.onIncomingInviteListener = callbacks.onIncomingInvite;
  }

  public setRoomListeners(listeners: {
    onMatched?: (result: MatchFoundResult) => void;
    onRoomCreated?: (data: { code: string; trackId: TrackId; online?: boolean }) => void;
    onRoomError?: (message: string) => void;
    onFriendsStatus?: (onlineCodes: string[]) => void;
  }): void {
    this.onMatchedListener = listeners.onMatched;
    this.onRoomCreatedListener = listeners.onRoomCreated;
    this.onRoomErrorListener = listeners.onRoomError;
    this.onFriendsStatusListener = listeners.onFriendsStatus;
  }

  private handleMessage = (ev: MessageEvent) => {
    try {
      const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
      const type = msg.type;
      if (type === 'pvp:matched') {
        this.clearTimers();
        this.onMatchedListener?.({
          roomId: String(msg.roomId),
          trackId: (msg.trackId as TrackId) || 'coastal',
          role: msg.role === 'guest' ? 'guest' : 'host',
          opponent: msg.opponent as OpponentProfile,
          isHuman: true,
        });
      } else if (type === 'pvp:opponent_state') {
        this.onRemoteState?.(msg.payload as RemoteRaceState);
      } else if (type === 'pvp:opponent_left') {
        this.onOpponentLeft?.();
      } else if (type === 'pvp:room_created') {
        this.onRoomCreatedListener?.({
          code: String(msg.code),
          trackId: (msg.trackId as TrackId) || 'coastal',
        });
      } else if (type === 'pvp:challenge_sent') {
        this.onRoomCreatedListener?.({
          code: String(msg.code),
          trackId: (msg.trackId as TrackId) || 'coastal',
          online: Boolean(msg.online),
        });
      } else if (type === 'pvp:room_error') {
        this.onRoomErrorListener?.(String(msg.message || 'Unable to join room.'));
      } else if (type === 'pvp:friends_status') {
        const codes = Array.isArray(msg.onlineCodes) ? (msg.onlineCodes as string[]) : [];
        this.onFriendsStatusListener?.(codes);
      } else if (type === 'pvp:incoming_invite') {
        this.onIncomingInviteListener?.({
          code: String(msg.code),
          trackId: (msg.trackId as TrackId) || 'coastal',
          from: msg.from as OpponentProfile,
        });
      } else if (type === 'pvp:friend_lookup_result') {
        const reqId = String(msg.requestId || '');
        const resolver = this.lookupResolvers.get(reqId);
        if (resolver) {
          this.lookupResolvers.delete(reqId);
          resolver({
            online: Boolean(msg.online),
            profile: msg.profile as OpponentProfile | undefined,
          });
        }
      }
    } catch {
      // ignore malformed messages
    }
  };

  private ensureSocket(): Promise<WebSocket | null> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(this.ws);
    }
    if (this.connectingPromise) {
      return this.connectingPromise;
    }

    this.connectingPromise = new Promise((resolve) => {
      try {
        const configuredServer = import.meta.env.VITE_SERVER_URL?.trim();
        let wsUrl: string;
        if (configuredServer) {
          const cleanBase = configuredServer.replace(/\/+$/, '');
          wsUrl = `${cleanBase.replace(/^http/i, 'ws')}/ws`;
        } else {
          const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          wsUrl = `${proto}//${window.location.host}/ws`;
        }
        const socket = new WebSocket(wsUrl);
        socket.onmessage = this.handleMessage;
        this.ws = socket;

        const timeout = window.setTimeout(() => {
          this.connectingPromise = null;
          resolve(null);
        }, 2500);

        socket.onopen = () => {
          window.clearTimeout(timeout);
          this.connectingPromise = null;
          resolve(socket);
        };
        socket.onerror = () => {
          window.clearTimeout(timeout);
          this.connectingPromise = null;
          resolve(null);
        };
        socket.onclose = () => {
          if (this.ws === socket) this.ws = null;
          this.connectingPromise = null;
        };
      } catch {
        this.connectingPromise = null;
        resolve(null);
      }
    });
    return this.connectingPromise;
  }

  public async registerPresence(friendCode: string, profile: OpponentProfile): Promise<void> {
    const socket = await this.ensureSocket();
    if (!socket) return;
    socket.send(JSON.stringify({ type: 'pvp:register', friendCode, profile }));
  }

  public async checkOnlineFriends(codes: string[]): Promise<void> {
    const socket = await this.ensureSocket();
    if (!socket || codes.length === 0) return;
    socket.send(JSON.stringify({ type: 'pvp:check_friends', codes }));
  }

  public async lookupFriend(friendCode: string): Promise<{ online: boolean; profile?: OpponentProfile }> {
    const socket = await this.ensureSocket();
    if (!socket) return { online: false };
    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    return new Promise((resolve) => {
      const t = window.setTimeout(() => {
        this.lookupResolvers.delete(requestId);
        resolve({ online: false });
      }, 2000);
      this.lookupResolvers.set(requestId, (res) => {
        window.clearTimeout(t);
        resolve(res);
      });
      socket.send(JSON.stringify({ type: 'pvp:lookup_friend', friendCode, requestId }));
    });
  }

  public async createPrivateRoom(profile: OpponentProfile, trackId: TrackId): Promise<boolean> {
    const socket = await this.ensureSocket();
    if (!socket) return false;
    socket.send(JSON.stringify({ type: 'pvp:create_room', profile, trackId }));
    return true;
  }

  public cancelPrivateRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'pvp:cancel_room' }));
    }
  }

  public async joinPrivateRoom(code: string, profile: OpponentProfile): Promise<boolean> {
    const socket = await this.ensureSocket();
    if (!socket) return false;
    socket.send(JSON.stringify({ type: 'pvp:join_room', code, profile }));
    return true;
  }

  public async challengeFriend(targetFriendCode: string, profile: OpponentProfile, trackId: TrackId): Promise<boolean> {
    const socket = await this.ensureSocket();
    if (!socket) return false;
    socket.send(JSON.stringify({ type: 'pvp:challenge_friend', targetFriendCode, profile, trackId }));
    return true;
  }

  public startMatchmaking(
    playerProfile: OpponentProfile,
    preferredTrack: TrackId,
    onTickCountdown: (secLeft: number) => void,
    onMatched: (result: MatchFoundResult) => void,
  ): () => void {
    this.clearTimers();
    let settled = false;
    let remaining = 5;
    onTickCountdown(remaining);

    const prevMatched = this.onMatchedListener;
    this.onMatchedListener = (result) => {
      if (settled) return;
      settled = true;
      this.clearTimers();
      this.onMatchedListener = prevMatched;
      onMatched(result);
    };

    const pickBot = (): MatchFoundResult => {
      const bot = BOT_OPPONENTS[Math.floor(Math.random() * BOT_OPPONENTS.length)];
      return {
        roomId: `bot-${Date.now().toString(36)}`,
        trackId: preferredTrack,
        role: 'host',
        opponent: { ...bot, isHuman: false },
        isHuman: false,
      };
    };

    this.countdownInterval = window.setInterval(() => {
      remaining -= 1;
      onTickCountdown(Math.max(0, remaining));
    }, 1000);

    // 5-second automatic seamless AI-bot fallback
    this.fallbackTimer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      this.clearTimers();
      this.onMatchedListener = prevMatched;
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'pvp:cancel' }));
      }
      onMatched(pickBot());
    }, 5000);

    void this.ensureSocket().then((socket) => {
      if (settled || !socket) return;
      socket.send(
        JSON.stringify({
          type: 'pvp:queue',
          profile: playerProfile,
          trackId: preferredTrack,
        }),
      );
    });

    return () => {
      settled = true;
      this.clearTimers();
      this.onMatchedListener = prevMatched;
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'pvp:cancel' }));
      }
    };
  }

  public sendRaceState(payload: RemoteRaceState): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'pvp:state', payload }));
    }
  }

  public leaveRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'pvp:leave_room' }));
    }
  }

  private clearTimers(): void {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.countdownInterval !== null) {
      window.clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }

  public dispose(): void {
    this.clearTimers();
    this.leaveRoom();
    this.ws?.close();
    this.ws = null;
  }
}
