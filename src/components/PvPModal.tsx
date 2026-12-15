import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Globe,
  Hash,
  KeyRound,
  RotateCcw,
  Share2,
  Swords,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CAR_CATALOG,
  computeEffectiveStats,
  getUpgradeLabel,
  TRACK_CATALOG,
} from '../game/constants';
import type { MatchFoundResult, PvPClient } from '../game/pvpClient';
import type {
  ActiveRaceConfig,
  FriendRecord,
  OpponentProfile,
  PlayerSaveState,
  StatKey,
  TrackId,
} from '../game/types';

interface PvPModalProps {
  save: PlayerSaveState;
  pvpClient: PvPClient;
  initialRoomCode?: string | null;
  useInAppKeyboard?: boolean;
  onClearInitialRoomCode?: () => void;
  onAddFriend: (friend: FriendRecord) => void;
  onRemoveFriend: (friendCode: string) => void;
  onClose: () => void;
  onStartPvPRace: (config: ActiveRaceConfig) => void;
}

const STAT_KEYS: StatKey[] = ['topSpeed', 'acceleration', 'nitroSpeed', 'handling'];

export const PvPModal: React.FC<PvPModalProps> = ({
  save,
  pvpClient,
  initialRoomCode,
  useInAppKeyboard = false,
  onClearInitialRoomCode,
  onAddFriend,
  onRemoveFriend,
  onClose,
  onStartPvPRace,
}) => {
  const [selectedTrack, setSelectedTrack] = useState<TrackId>('coastal');
  const [lobbyTab, setLobbyTab] = useState<'quick' | 'room' | 'friends'>(
    initialRoomCode ? 'room' : 'quick',
  );
  const [stage, setStage] = useState<'lobby' | 'searching' | 'room_wait' | 'vs'>(
    initialRoomCode ? 'lobby' : save.lastPvPOpponent ? 'vs' : 'lobby',
  );
  const [countdown, setCountdown] = useState(5);
  const [roomCode, setRoomCode] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialRoomCode ?? '');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Friend management state
  const [friendInput, setFriendInput] = useState('');
  const [friendNotice, setFriendNotice] = useState<string | null>(null);
  const [onlineFriendCodes, setOnlineFriendCodes] = useState<string[]>([]);
  const [waitingFriendStatus, setWaitingFriendStatus] = useState<boolean | null>(null);

  const [matchResult, setMatchResult] = useState<MatchFoundResult | null>(
    !initialRoomCode && save.lastPvPOpponent
      ? {
          roomId: `rematch-${Date.now()}`,
          trackId: 'coastal',
          role: 'host',
          opponent: save.lastPvPOpponent,
          isHuman: false,
        }
      : null,
  );
  const cancelSearchRef = useRef<(() => void) | null>(null);

  const playerCarDef = CAR_CATALOG.find((c) => c.id === save.selectedCarId) ?? CAR_CATALOG[0];
  const playerOwned = save.ownedCars[playerCarDef.id];
  const playerStats = computeEffectiveStats(playerCarDef, playerOwned);

  const playerProfile: OpponentProfile = useMemo(
    () => ({
      id: 'player_self',
      name: save.playerName || 'Driver',
      flag: save.playerFlag,
      country: 'Player',
      avatarColor: save.avatarColor,
      carId: playerCarDef.id,
      carName: playerCarDef.name,
      carClass: playerCarDef.carClass,
      paintColor: playerOwned?.paintColor ?? playerCarDef.defaultColor,
      trophies: save.trophies,
      stats: playerStats,
      isHuman: true,
      friendCode: save.friendCode,
    }),
    [
      save.playerName,
      save.playerFlag,
      save.avatarColor,
      save.trophies,
      save.friendCode,
      playerCarDef,
      playerOwned,
      playerStats,
    ],
  );

  // Wire WebSocket room & presence listeners
  useEffect(() => {
    pvpClient.setRoomListeners({
      onMatched: (result) => {
        setRoomError(null);
        setMatchResult(result);
        setStage('vs');
      },
      onRoomCreated: ({ code, trackId, online }) => {
        setRoomCode(code);
        setSelectedTrack(trackId);
        setWaitingFriendStatus(online ?? null);
        setRoomError(null);
        setStage('room_wait');
      },
      onRoomError: (msg) => {
        setRoomError(msg);
      },
      onFriendsStatus: (codes) => {
        setOnlineFriendCodes(codes);
      },
    });

    void pvpClient.registerPresence(save.friendCode, playerProfile);
    if (save.friends.length > 0) {
      void pvpClient.checkOnlineFriends(save.friends.map((f) => f.friendCode));
    }

    return () => {
      cancelSearchRef.current?.();
      pvpClient.cancelPrivateRoom();
      pvpClient.setRoomListeners({});
    };
  }, [pvpClient, save.friendCode, save.friends, playerProfile]);

  // Auto-join if opened with an invite room code
  useEffect(() => {
    if (initialRoomCode) {
      setJoinCodeInput(initialRoomCode);
      setLobbyTab('room');
      onClearInitialRoomCode?.();
    }
  }, [initialRoomCode, onClearInitialRoomCode]);

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const beginSearch = () => {
    setRoomError(null);
    setStage('searching');
    cancelSearchRef.current = pvpClient.startMatchmaking(
      playerProfile,
      selectedTrack,
      (sec) => setCountdown(sec),
      (result) => {
        setMatchResult(result);
        setStage('vs');
      },
    );
  };

  const handleCreateRoom = async () => {
    setRoomError(null);
    setWaitingFriendStatus(null);
    const ok = await pvpClient.createPrivateRoom(playerProfile, selectedTrack);
    if (!ok) {
      setRoomError('Could not connect to multiplayer server.');
    }
  };

  const handleJoinRoom = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = joinCodeInput.trim().toUpperCase();
    if (clean.length < 4) {
      setRoomError('Enter a valid 6-character room code.');
      return;
    }
    setRoomError(null);
    const ok = await pvpClient.joinPrivateRoom(clean, playerProfile);
    if (!ok) {
      setRoomError('Could not connect to multiplayer server.');
    }
  };

  const handleAddFriendByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = friendInput.trim().toUpperCase();
    if (!code || code.length < 4) {
      setFriendNotice('Enter a valid Driver Friend Code (e.g. APX-XXXXX).');
      return;
    }
    if (code === save.friendCode.toUpperCase()) {
      setFriendNotice('You cannot add your own Friend Code.');
      return;
    }
    if (save.friends.some((f) => f.friendCode.toUpperCase() === code)) {
      setFriendNotice('Driver is already in your Friends List.');
      return;
    }

    const res = await pvpClient.lookupFriend(code);
    if (res.online && res.profile) {
      onAddFriend({
        id: res.profile.id,
        name: res.profile.name,
        flag: res.profile.flag,
        friendCode: code,
        carName: res.profile.carName,
        carClass: res.profile.carClass,
        trophies: res.profile.trophies,
        addedAt: Date.now(),
      });
      setOnlineFriendCodes((prev) => (prev.includes(code) ? prev : [...prev, code]));
      setFriendInput('');
      setFriendNotice(`${res.profile.name} added to Friends!`);
    } else {
      onAddFriend({
        id: `friend_${code}`,
        name: `Racer ${code}`,
        flag: '🏁',
        friendCode: code,
        carName: 'Street Challenger',
        carClass: 'B',
        trophies: 500,
        addedAt: Date.now(),
      });
      setFriendInput('');
      setFriendNotice(`Saved Friend Code ${code}. Invite them anytime!`);
    }
  };

  const handleChallengeFriend = async (friend: FriendRecord) => {
    setRoomError(null);
    const ok = await pvpClient.challengeFriend(friend.friendCode, playerProfile, selectedTrack);
    if (!ok) {
      setRoomError('Could not connect to multiplayer server.');
    }
  };

  const handleLaunchRace = () => {
    if (!matchResult) return;
    const tr = TRACK_CATALOG.find((t) => t.id === matchResult.trackId)!;
    onStartPvPRace({
      mode: 'pvp',
      title: `PvP 1v1 · ${tr.name}`,
      trackId: matchResult.trackId,
      laps: 2,
      aiCount: 1,
      aiDifficulty: 0.96,
      pvpRoomId: matchResult.roomId,
      pvpOpponent: matchResult.opponent,
      pvpIsHuman: matchResult.isHuman,
      pvpRole: matchResult.role,
    });
  };

  const opp = matchResult?.opponent;
  const oppFriendCode = opp?.friendCode || (opp ? opp.id.toUpperCase() : '');
  const oppAlreadyFriend = opp
    ? save.friends.some((f) => f.friendCode === oppFriendCode || f.name === opp.name)
    : false;

  const shareInviteLink = roomCode
    ? `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`
    : '';

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/84 flex items-center justify-center p-2.5 @5xl:p-4">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/15 rounded-2xl p-3.5 @5xl:p-6 shadow-2xl max-h-[94%] overflow-y-auto">
        <div className="flex items-center justify-between pb-2.5 @5xl:pb-4 border-b border-white/10 mb-3 @5xl:mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe className="w-5 h-5 @5xl:w-6 @5xl:h-6 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base @2xl:text-lg @5xl:text-2xl font-bold text-white truncate">
                1v1 Online PvP &amp; Friends
              </h2>
              <p className="text-[10px] @5xl:text-xs text-slate-400 truncate">
                Quick Match, Private Room Code 1v1, or Challenge Friends directly
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              cancelSearchRef.current?.();
              pvpClient.cancelPrivateRoom();
              onClose();
            }}
            className="p-1.5 @5xl:p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4 @5xl:w-5 @5xl:h-5" />
          </button>
        </div>

        {/* Lobby Sub-navigation Tabs */}
        {stage === 'lobby' && (
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 @5xl:mb-4">
            <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-white/10">
              <button
                onClick={() => {
                  setLobbyTab('quick');
                  setRoomError(null);
                }}
                className={`px-2.5 @5xl:px-3.5 py-1.5 rounded-lg text-[11px] @5xl:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  lobbyTab === 'quick'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                Quick 1v1
              </button>
              <button
                onClick={() => {
                  setLobbyTab('room');
                  setRoomError(null);
                }}
                className={`px-2.5 @5xl:px-3.5 py-1.5 rounded-lg text-[11px] @5xl:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  lobbyTab === 'room'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Room Code
              </button>
              <button
                onClick={() => {
                  setLobbyTab('friends');
                  setRoomError(null);
                  if (save.friends.length > 0) {
                    void pvpClient.checkOnlineFriends(save.friends.map((f) => f.friendCode));
                  }
                }}
                className={`px-2.5 @5xl:px-3.5 py-1.5 rounded-lg text-[11px] @5xl:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  lobbyTab === 'friends'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Friends ({save.friends.length})
              </button>
            </div>

            {/* Your Friend Code Chip */}
            <button
              type="button"
              onClick={() => copyText(save.friendCode, 'my_code')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-white/10 hover:border-cyan-400/50 flex items-center gap-1.5 text-[11px] @5xl:text-xs"
            >
              <span className="text-slate-400">Your ID:</span>
              <span className="font-mono-num font-bold text-cyan-300">{save.friendCode}</span>
              {copiedKey === 'my_code' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>
          </div>
        )}

        {/* TAB 1: Quick 1v1 */}
        {stage === 'lobby' && lobbyTab === 'quick' && (
          <div className="space-y-3 @5xl:space-y-4">
            <div>
              <div className="text-xs font-bold text-slate-300 mb-2">Choose Preferred Circuit</div>
              <div className="grid grid-cols-2 @md:grid-cols-4 gap-2 @5xl:gap-2.5">
                {TRACK_CATALOG.map((tr) => (
                  <button
                    key={tr.id}
                    onClick={() => setSelectedTrack(tr.id)}
                    className={`p-2.5 @5xl:p-3 rounded-xl border text-left transition-colors ${
                      selectedTrack === tr.id
                        ? 'bg-slate-800 border-cyan-400'
                        : 'bg-slate-950/70 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="font-display text-xs @5xl:text-sm font-bold text-white">{tr.name}</div>
                    <div className="text-[10px] @5xl:text-[11px] text-slate-400 mt-0.5">{tr.location}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-950/80 border border-white/10 rounded-xl p-3.5 @5xl:p-5 flex flex-row items-center justify-between gap-4">
              <div>
                <div className="text-[11px] @5xl:text-xs text-cyan-400 font-semibold">Ready on Grid</div>
                <div className="font-display text-sm @5xl:text-lg font-bold text-white">
                  {save.playerFlag} {save.playerName} · {playerCarDef.name} (Class {playerCarDef.carClass})
                </div>
                <div className="text-[11px] @5xl:text-xs text-slate-400 mt-0.5">Trophies: {save.trophies} 🏆</div>
              </div>
              <button
                onClick={beginSearch}
                className="px-5 @5xl:px-6 py-2.5 @5xl:py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs @5xl:text-sm flex items-center gap-2 whitespace-nowrap"
              >
                <Swords className="w-4 h-4" />
                Find 1v1 Match
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: Private 1v1 Room Code (Create or Join) */}
        {stage === 'lobby' && lobbyTab === 'room' && (
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-3 @5xl:gap-4">
            {/* Create 1v1 Room */}
            <div className="bg-slate-950/85 border border-white/10 rounded-2xl p-3.5 @5xl:p-5 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center gap-2 text-cyan-400 font-display font-bold text-sm @5xl:text-base mb-1">
                  <Hash className="w-4 h-4" />
                  Create 1v1 Room Code
                </div>
                <p className="text-[11px] @5xl:text-xs text-slate-400 mb-3">
                  Select a track, create a private 6-character code, and share it with your friend for a real-time 1v1 race.
                </p>

                <div className="grid grid-cols-2 gap-1.5">
                  {TRACK_CATALOG.map((tr) => (
                    <button
                      key={tr.id}
                      onClick={() => setSelectedTrack(tr.id)}
                      className={`p-2 rounded-lg border text-left text-[11px] transition-colors ${
                        selectedTrack === tr.id
                          ? 'bg-slate-800 border-cyan-400 text-white font-bold'
                          : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      {tr.name}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => void handleCreateRoom()}
                className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-xs @5xl:text-sm flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                Generate Room Code
              </button>
            </div>

            {/* Join 1v1 Room by Code */}
            <form
              onSubmit={(e) => void handleJoinRoom(e)}
              className="bg-slate-950/85 border border-white/10 rounded-2xl p-3.5 @5xl:p-5 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center gap-2 text-amber-400 font-display font-bold text-sm @5xl:text-base mb-1">
                  <Swords className="w-4 h-4" />
                  Join Friend&apos;s 1v1 Room
                </div>
                <p className="text-[11px] @5xl:text-xs text-slate-400 mb-3">
                  Enter the 6-character code from your friend to connect directly to their VS grid.
                </p>

                <label className="block text-[11px] font-bold text-slate-300 mb-1">Room Code</label>
                <input
                  type="text"
                  maxLength={8}
                  value={joinCodeInput}
                  inputMode={useInAppKeyboard ? 'none' : 'text'}
                  data-kb-label="Room Code"
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. APEX84"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-white font-mono-num text-base tracking-widest uppercase text-center focus:outline-none focus:border-amber-400"
                />
                {roomError && (
                  <div className="text-[11px] text-rose-400 font-semibold mt-2">{roomError}</div>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs @5xl:text-sm flex items-center justify-center gap-2"
              >
                <Flame className="w-4 h-4 fill-slate-950" />
                Join 1v1 Race
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: Friends List & Add Friend */}
        {stage === 'lobby' && lobbyTab === 'friends' && (
          <div className="space-y-3">
            {/* Add Friend Bar */}
            <form
              onSubmit={(e) => void handleAddFriendByCode(e)}
              className="bg-slate-950/85 border border-white/10 rounded-xl p-3 flex flex-col @md:flex-row items-stretch @md:items-center gap-2"
            >
              <div className="flex-1 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-400 shrink-0" />
                <input
                  type="text"
                  maxLength={12}
                  value={friendInput}
                  inputMode={useInAppKeyboard ? 'none' : 'text'}
                  data-kb-label="Friend ID"
                  onChange={(e) => setFriendInput(e.target.value.toUpperCase())}
                  placeholder="Enter Friend ID (e.g. APX-7K4M)"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white font-mono-num text-xs uppercase focus:outline-none focus:border-emerald-400"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs whitespace-nowrap"
              >
                Add Friend
              </button>
            </form>

            {friendNotice && (
              <div className="text-xs text-cyan-300 font-semibold px-1">{friendNotice}</div>
            )}

            {/* Saved Friends List */}
            {save.friends.length === 0 ? (
              <div className="bg-slate-950/70 border border-white/10 rounded-xl p-6 text-center space-y-1.5">
                <Users className="w-7 h-7 text-slate-500 mx-auto" />
                <div className="font-display text-sm font-bold text-slate-200">No Friends Added Yet</div>
                <p className="text-xs text-slate-400">
                  Share your Driver ID (<span className="font-mono-num text-cyan-300">{save.friendCode}</span>) or enter a friend&apos;s ID above to race 1v1 anytime.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 @md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {save.friends.map((fr) => {
                  const isOnline = onlineFriendCodes.includes(fr.friendCode.toUpperCase());
                  return (
                    <div
                      key={fr.friendCode}
                      className="bg-slate-950/85 border border-white/10 rounded-xl p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-base">{fr.flag}</span>
                          <span className="font-display text-xs @5xl:text-sm font-bold text-white truncate">
                            {fr.name}
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              isOnline ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {isOnline ? '· Online' : '· Offline'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono-num truncate">
                          {fr.friendCode} · {fr.carName} · {fr.trophies} 🏆
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleChallengeFriend(fr)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] flex items-center gap-1"
                        >
                          <Swords className="w-3 h-3" />
                          1v1
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(fr.friendCode)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300"
                          aria-label="Remove friend"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Waiting in Private 1v1 Room */}
        {stage === 'room_wait' && (
          <div className="py-5 @5xl:py-8 text-center space-y-3">
            <div className="w-10 h-10 @5xl:w-14 @5xl:h-14 mx-auto rounded-full border-4 border-cyan-400/30 border-t-cyan-400 animate-spin" />
            <div>
              <div className="text-xs text-cyan-300 font-semibold">
                {waitingFriendStatus === true
                  ? 'Challenge Sent! Waiting for Friend to Accept...'
                  : waitingFriendStatus === false
                    ? 'Friend is offline — Share this 1v1 Room Code with them!'
                    : 'Private 1v1 Room Open — Share Code to Start!'}
              </div>
              <div className="mt-2 inline-flex items-center gap-3 px-5 py-2.5 rounded-2xl bg-slate-950 border border-cyan-400/40">
                <span className="font-mono-num text-2xl @5xl:text-4xl font-bold tracking-[0.22em] text-amber-400">
                  {roomCode}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => copyText(roomCode, 'room_code')}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5"
              >
                {copiedKey === 'room_code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'room_code' ? 'Copied Code' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={() => copyText(shareInviteLink, 'room_link')}
                className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-bold text-cyan-200 flex items-center gap-1.5"
              >
                {copiedKey === 'room_link' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                {copiedKey === 'room_link' ? 'Link Copied' : 'Copy Invite Link'}
              </button>
              <button
                type="button"
                onClick={() => {
                  pvpClient.cancelPrivateRoom();
                  setStage('lobby');
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/70 border border-rose-500/30 text-xs font-semibold text-rose-200"
              >
                Cancel Room
              </button>
            </div>
          </div>
        )}

        {/* Searching Quick Lobby */}
        {stage === 'searching' && (
          <div className="py-8 @5xl:py-12 text-center space-y-3 @5xl:space-y-4">
            <div className="w-12 h-12 @5xl:w-16 @5xl:h-16 mx-auto rounded-full border-4 border-cyan-400/30 border-t-cyan-400 animate-spin" />
            <h3 className="font-display text-xl @5xl:text-2xl font-bold text-white">Searching Live Lobby...</h3>
            <p className="text-xs @5xl:text-sm text-slate-300">
              Waiting for online challenger · AI Rival fallback in{' '}
              <span className="font-mono-num font-bold text-amber-400">{countdown}s</span>
            </p>
            <button
              onClick={() => {
                cancelSearchRef.current?.();
                setStage('lobby');
              }}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
            >
              Cancel Search
            </button>
          </div>
        )}

        {/* Split-Screen VS Screen */}
        {stage === 'vs' && opp && (
          <div className="space-y-3 @5xl:space-y-5">
            <div className="flex items-center justify-between text-[11px] @5xl:text-xs text-slate-400">
              <button
                type="button"
                onClick={() => setStage('lobby')}
                className="text-cyan-300 hover:text-cyan-200 font-semibold"
              >
                ← Lobby / Room Code / Friends
              </button>
              <span>
                {matchResult?.isHuman ? 'Live Human Challenger Connected' : 'Ranked Street Challenger Matched'} ·{' '}
                {TRACK_CATALOG.find((t) => t.id === matchResult?.trackId)?.name}
              </span>
            </div>

            <div className="grid grid-cols-1 @md:grid-cols-[1fr_auto_1fr] gap-2.5 @5xl:gap-4 items-stretch">
              {/* Player Card */}
              <div className="bg-slate-950/90 border border-cyan-400/35 rounded-2xl p-3 @5xl:p-4">
                <div className="flex items-center gap-2.5 @5xl:gap-3 mb-2.5 @5xl:mb-4">
                  <div
                    className="w-10 h-10 @5xl:w-12 @5xl:h-12 rounded-xl flex items-center justify-center text-xl @5xl:text-2xl font-bold border border-white/20"
                    style={{ backgroundColor: playerProfile.avatarColor }}
                  >
                    {playerProfile.flag}
                  </div>
                  <div>
                    <div className="font-display text-sm @5xl:text-lg font-bold text-white">{playerProfile.name}</div>
                    <div className="text-[11px] @5xl:text-xs text-cyan-300">
                      {playerProfile.carName} · Class {playerProfile.carClass}
                    </div>
                    <div className="text-[11px] @5xl:text-xs text-amber-400 font-mono-num flex items-center gap-1 mt-0.5">
                      <Trophy className="w-3 h-3 @5xl:w-3.5 @5xl:h-3.5" /> {playerProfile.trophies}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 @5xl:space-y-2.5">
                  {STAT_KEYS.map((k) => (
                    <div key={k}>
                      <div className="flex justify-between text-[11px] @5xl:text-xs mb-0.5">
                        <span className="text-slate-400">{getUpgradeLabel(k)}</span>
                        <span className="font-mono-num font-bold text-white">{playerProfile.stats[k]}</span>
                      </div>
                      <div className="h-1.5 @5xl:h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-cyan-400" style={{ width: `${playerProfile.stats[k]}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* VS Divider */}
              <div className="flex items-center justify-center">
                <div className="w-11 h-11 @5xl:w-14 @5xl:h-14 rounded-2xl bg-amber-500 text-slate-950 font-display text-xl @5xl:text-2xl font-bold italic flex items-center justify-center shadow-lg">
                  VS
                </div>
              </div>

              {/* Opponent Card + Add Friend Action */}
              <div className="bg-slate-950/90 border border-rose-400/35 rounded-2xl p-3 @5xl:p-4">
                <div className="flex items-start justify-between gap-2 mb-2.5 @5xl:mb-4">
                  <div className="flex items-center gap-2.5 @5xl:gap-3 min-w-0">
                    <div
                      className="w-10 h-10 @5xl:w-12 @5xl:h-12 rounded-xl flex items-center justify-center text-xl @5xl:text-2xl font-bold border border-white/20 shrink-0"
                      style={{ backgroundColor: opp.avatarColor }}
                    >
                      {opp.flag}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm @5xl:text-lg font-bold text-white truncate">{opp.name}</div>
                      <div className="text-[11px] @5xl:text-xs text-rose-300 truncate">
                        {opp.carName} · Class {opp.carClass}
                      </div>
                      <div className="text-[11px] @5xl:text-xs text-amber-400 font-mono-num flex items-center gap-1 mt-0.5">
                        <Trophy className="w-3 h-3 @5xl:w-3.5 @5xl:h-3.5" /> {opp.trophies}
                      </div>
                    </div>
                  </div>

                  {!oppAlreadyFriend ? (
                    <button
                      type="button"
                      onClick={() =>
                        onAddFriend({
                          id: opp.id,
                          name: opp.name,
                          flag: opp.flag,
                          friendCode: oppFriendCode,
                          carName: opp.carName,
                          carClass: opp.carClass,
                          trophies: opp.trophies,
                          addedAt: Date.now(),
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold flex items-center gap-1 shrink-0"
                    >
                      <UserPlus className="w-3 h-3" />
                      Add Friend
                    </button>
                  ) : (
                    <span className="text-[10px] text-emerald-400 font-bold shrink-0">Friend ✓</span>
                  )}
                </div>

                <div className="space-y-1.5 @5xl:space-y-2.5">
                  {STAT_KEYS.map((k) => (
                    <div key={k}>
                      <div className="flex justify-between text-[11px] @5xl:text-xs mb-0.5">
                        <span className="text-slate-400">{getUpgradeLabel(k)}</span>
                        <span className="font-mono-num font-bold text-white">{opp.stats[k]}</span>
                      </div>
                      <div className="h-1.5 @5xl:h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-rose-500" style={{ width: `${opp.stats[k]}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* CHALLENGE, REVENGE, and RACING buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 @5xl:gap-3 pt-1">
              <button
                onClick={beginSearch}
                className="px-4 @5xl:px-5 py-2 @5xl:py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-display font-bold text-xs @5xl:text-sm flex items-center gap-2 whitespace-nowrap"
              >
                <Swords className="w-4 h-4 text-cyan-400" />
                CHALLENGE
              </button>

              <button
                onClick={handleLaunchRace}
                className={`px-4 @5xl:px-5 py-2 @5xl:py-3 rounded-xl border font-display font-bold text-xs @5xl:text-sm flex items-center gap-2 whitespace-nowrap ${
                  save.lastPvPLost
                    ? 'bg-rose-600 hover:bg-rose-500 border-rose-300 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 border-white/15 text-slate-200'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                REVENGE
              </button>

              <button
                onClick={handleLaunchRace}
                className="px-6 @5xl:px-8 py-2 @5xl:py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs @5xl:text-sm flex items-center gap-2 shadow-lg whitespace-nowrap"
              >
                <Flame className="w-4 h-4" />
                RACING
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
