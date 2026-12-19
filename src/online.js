'use strict';

(() => {
  const APP_ID = 'kashchenko-fight-p2p-v2';
  const ROOM_ID = 'kashchenko-lobby';
  const NICK_STORAGE_KEY = 'kashchenko_nick_v1';
  const HEARTBEAT_MS = 3000;
  const PEER_TTL_MS = 11000;
  const CHALLENGE_TIMEOUT_MS = 30000;
  const INVITE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
  const INVITE_PREFIX = 'kashchenko-inv-';
  const RTC_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
  };
  const CDN_URLS = [
    'https://esm.run/@trystero-p2p/mqtt@0.27.0',
    'https://esm.sh/@trystero-p2p/mqtt@0.27.0',
  ];

  const fallbackClientId = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  let selfPeerId = fallbackClientId;
  let trysteroMod = null;
  let trysteroPromise = null;
  let leavingPromise = Promise.resolve();
  let room = null;
  let sendPresence = null;
  let sendMatch = null;
  let sendNet = null;
  let heartbeatTimer = 0;
  let relayCheckTimer = 0;
  let challengeTimer = 0;
  let sentSequence = 0;
  let receivedSequence = 0;
  const roomListeners = [];
  let fighterIds = new Set();
  let arenaIds = new Set();

  let sessionToken = 0;
  let currentRoomId = ROOM_ID;
  let status = 'idle'; // idle | connecting | connected | error
  let phase = 'lobby'; // lobby | outgoing | incoming | invite_wait | invite_nick | invite_join | select | fighting | finished
  let match = null;
  let invite = null;
  let notice = '';
  let errorText = '';
  let lastRelayCount = 0;
  let looking = false;
  let nick = loadInitialNick();
  const connectedPeers = new Set();
  // The sender in the transport context is authoritative. Never trust a payload ID.
  const peers = new Map(); // peerId -> { nick, looking, seenAt }
  const listeners = new Set();
  const eventListeners = new Set();
  const netListeners = new Set();
  const retryTimers = new Map();

  function configure({ fighters, arenas }) {
    fighterIds = new Set(fighters);
    arenaIds = new Set(arenas);
  }

  function sanitizeNick(raw) {
    if (typeof raw !== 'string') return '';
    return raw.slice(0, 128).replace(/\s+/g, ' ').trim().slice(0, 24);
  }

  function tagFromId(id) {
    let hash = 2166136261;
    const str = String(id || '');
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return String((hash >>> 0) % 10000).padStart(4, '0');
  }

  function newMatchId() {
    return typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }

  function validId(id) {
    return typeof id === 'string' && /^[a-z0-9-]{1,64}$/i.test(id);
  }

  function newInviteCode() {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(bytes, b => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join('');
  }

  function normalizeInviteCode(raw) {
    if (typeof raw !== 'string' || raw.length !== 8) return '';
    const code = raw.toLowerCase();
    return [...code].every(c => INVITE_ALPHABET.includes(c)) ? code : '';
  }

  function loadInitialNick() {
    try {
      const saved = sanitizeNick(localStorage.getItem(NICK_STORAGE_KEY));
      if (saved) return saved;
    } catch {}
    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (tgUser) {
      const fromTg = sanitizeNick(tgUser.first_name || tgUser.username || '');
      if (fromTg) return fromTg;
    }
    return '';
  }

  function saveNick(value) {
    try {
      if (value) localStorage.setItem(NICK_STORAGE_KEY, value);
      else localStorage.removeItem(NICK_STORAGE_KEY);
    } catch {}
  }

  function liveRelayCount() {
    if (!trysteroMod || typeof trysteroMod.getRelaySockets !== 'function') return null;
    try {
      const sockets = trysteroMod.getRelaySockets();
      if (!sockets || typeof sockets !== 'object') return null;
      return Object.values(sockets).filter(ws => ws && ws.readyState === 1).length;
    } catch {
      return null;
    }
  }

  function cloneMatch() {
    return match ? { ...match } : null;
  }

  function getState() {
    const searchingPeers = [];
    for (const [id, info] of peers.entries()) {
      if (info.looking && info.nick) {
        searchingPeers.push({ id, nick: info.nick, tag: tagFromId(id) });
      }
    }
    searchingPeers.sort((a, b) => a.nick.localeCompare(b.nick, 'ru') || a.tag.localeCompare(b.tag));
    return {
      status,
      phase,
      match: cloneMatch(),
      inviteCode: invite?.code || '',
      notice,
      error: errorText,
      nick,
      tag: tagFromId(selfPeerId),
      looking,
      relayCount: liveRelayCount(),
      peerCount: peers.size,
      searchingPeers,
    };
  }

  function notify() {
    const snapshot = getState();
    for (const fn of listeners) {
      try { fn(snapshot); } catch (e) { if (window.__errs) window.__errs.push(String(e.stack || e)); }
    }
  }

  function emitEvent(evt) {
    for (const fn of eventListeners) {
      try { fn(evt); } catch (e) { if (window.__errs) window.__errs.push(String(e.stack || e)); }
    }
  }

  async function loadTrystero() {
    if (trysteroPromise) return trysteroPromise;
    trysteroPromise = (async () => {
      let lastErr = null;
      for (const url of CDN_URLS) {
        try {
          const mod = await import(url);
          if (typeof mod?.joinRoom === 'function') return mod;
        } catch (err) {
          lastErr = err;
        }
      }
      trysteroPromise = null;
      throw lastErr || new Error('Не удалось загрузить P2P-модуль');
    })();
    return trysteroPromise;
  }

  function broadcast(targetPeerId, ask = false) {
    sendPresence?.({
      nick,
      looking: phase === 'lobby' && Boolean(looking && nick),
      host: invite?.role === 'host',
      ask,
    }, targetPeerId);
  }

  function sendMatchMsg(payload, targetPeerId) {
    if (targetPeerId) sendMatch?.(payload, targetPeerId);
  }

  function sendInviteJoin() {
    if (phase !== 'invite_join' || !invite?.hostId || !nick) return;
    sendMatchMsg({
      type: 'invite_join',
      code: invite.code,
      requestId: invite.requestId,
      fromNick: nick,
    }, invite.hostId);
  }

  function sendNetMsg(payload) {
    if (phase !== 'fighting' || !match || !sendNet) return;
    sendNet({ ...payload, matchId: match.id, seq: ++sentSequence }, match.peerId);
  }

  function clearChallengeTimer() {
    clearTimeout(challengeTimer);
    challengeTimer = 0;
  }

  // The challenge deadline belongs to the phase and survives transport retries.
  function clearRoomTimers() {
    clearInterval(heartbeatTimer);
    heartbeatTimer = 0;
    clearTimeout(relayCheckTimer);
    relayCheckTimer = 0;
    for (const timer of retryTimers.values()) clearTimeout(timer);
    retryTimers.clear();
  }

  function resetMatchToLobby(reason, customNotice = '') {
    clearChallengeTimer();
    phase = 'lobby';
    match = null;
    invite = null;
    notice = customNotice;
    if (currentRoomId !== ROOM_ID && status !== 'idle') {
      connectRoom(ROOM_ID);
    } else {
      broadcast();
      notify();
    }
    if (reason) emitEvent({ type: 'aborted', reason, notice });
  }

  function peerGone(peerId) {
    peers.delete(peerId);
    if (match?.peerId === peerId && phase !== 'finished') {
      resetMatchToLobby('disconnect', 'Соперник отключился');
    } else if (invite?.hostId === peerId && (phase === 'invite_nick' || phase === 'invite_join')) {
      resetMatchToLobby('disconnect', 'Создатель ссылки вышел');
    } else {
      notify();
    }
  }

  function pruneStalePeers() {
    const now = Date.now();
    for (const [peerId, info] of peers) {
      if (now - info.seenAt > PEER_TTL_MS) peerGone(peerId);
    }
  }

  function extractPeerId(ref) {
    return typeof ref === 'string' ? ref : ref?.peerId;
  }

  function bindAction(nextRoom, name, token, handler) {
    const action = nextRoom.makeAction(name);
    roomListeners.push(action.onMessage((data, meta) => {
      const peerId = extractPeerId(meta);
      if (token !== sessionToken || !peerId || !connectedPeers.has(peerId)) return;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      handler(data, peerId);
    }));
    return (data, peerId) => {
      const owner = match;
      const failed = () => {
        if (token !== sessionToken || !owner || match !== owner || phase === 'finished') return;
        if (peerId !== owner.peerId || data.matchId !== owner.id) return;
        abortMatch('Ошибка отправки данных сопернику');
      };
      try {
        const sent = peerId ? action.send(data, { target: peerId }) : action.send(data);
        Promise.resolve(sent).catch(failed);
      } catch {
        // Let the current transition finish before aborting it, just as on rejection.
        Promise.resolve().then(failed);
      }
    };
  }

  function enterSelection() {
    clearChallengeTimer();
    phase = 'select';
    notice = '';
    notify();
    emitEvent({ type: 'enter_select', match: cloneMatch() });
  }

  function launchMatch() {
    phase = 'fighting';
    sentSequence = receivedSequence = 0;
    const host = match.role === 'host';
    const payload = {
      type: 'start',
      matchId: match.id,
      hostFighter: host ? match.selfFighter : match.peerFighter,
      guestFighter: host ? match.peerFighter : match.selfFighter,
      arena: match.arena,
    };
    if (host) sendMatchMsg(payload, match.peerId);
    notify();
    emitEvent({ ...payload, match: cloneMatch() });
  }

  function maybeLaunchMatch() {
    if (phase === 'select' && match.role === 'host' && match.selfReady && match.peerReady) launchMatch();
    else notify();
  }

  function makeMatch(id, role, peerId, peerNick, selfFighter, arena = null) {
    return {
      id, role, peerId, nick: peerNick, tag: tagFromId(peerId), arena, selfFighter,
      peerFighter: null, selfReady: false, peerReady: false,
    };
  }

  function handleInviteJoin(data, peerId) {
    if (invite?.role !== 'host' || data.code !== invite.code || !validId(data.requestId)) return;
    const fromNick = sanitizeNick(data.fromNick);
    if (!fromNick) return;
    const reply = { code: invite.code, requestId: data.requestId };
    const first = phase === 'invite_wait';
    if (first) {
      invite.requestId = data.requestId;
      match = makeMatch(newMatchId(), 'host', peerId, fromNick, invite.defaultFighter, invite.arena);
    } else if (match?.peerId !== peerId || invite.requestId !== data.requestId) {
      sendMatchMsg({ ...reply, type: 'invite_busy' }, peerId);
      return;
    }
    // Repeated joins from the accepted guest get the original acknowledgement.
    sendMatchMsg({
      ...reply, type: 'invite_accept', matchId: match.id, arena: match.arena, fromNick: nick,
    }, peerId);
    if (first) enterSelection();
  }

  function handleMatchMessage(data, peerId) {
    if (data.type === 'invite_join') return handleInviteJoin(data, peerId);
    if (data.type === 'invite_accept' || data.type === 'invite_busy') {
      if (phase !== 'invite_join' || peerId !== invite.hostId ||
          data.code !== invite.code || data.requestId !== invite.requestId) return;
      if (data.type === 'invite_busy') {
        resetMatchToLobby('busy', 'Бой по этой ссылке уже начался');
        return;
      }
      const fromNick = sanitizeNick(data.fromNick);
      if (!validId(data.matchId) || !arenaIds.has(data.arena) || !fromNick) {
        resetMatchToLobby('invalid', 'Некорректное приглашение');
        return;
      }
      match = makeMatch(data.matchId, 'guest', peerId, fromNick, invite.defaultFighter, data.arena);
      enterSelection();
      return;
    }

    if (!validId(data.matchId)) return;
    if (data.type === 'challenge') {
      if (currentRoomId !== ROOM_ID || !peers.has(peerId)) return;
      const fromNick = sanitizeNick(data.fromNick);
      if (!fromNick) return;
      if (phase !== 'lobby' || !looking || !nick) {
        sendMatchMsg({ type: 'busy', matchId: data.matchId }, peerId);
        return;
      }
      notice = '';
      phase = 'incoming';
      match = makeMatch(data.matchId, 'guest', peerId, fromNick, null);
      startChallengeTimer('incoming', match.id);
      broadcast();
      notify();
      emitEvent({ type: 'incoming', match: cloneMatch() });
      return;
    }

    if (!match || data.matchId !== match.id || peerId !== match.peerId) {
      if (data.type === 'accept' || data.type === 'pick') {
        sendMatchMsg({ type: 'abort', matchId: data.matchId }, peerId);
      }
      return;
    }
    if (phase === 'finished') return;
    if (data.type === 'busy' && phase === 'outgoing') {
      resetMatchToLobby('busy', 'Игрок уже занят другим боем');
      return;
    }
    if (data.type === 'decline' && phase === 'outgoing') {
      resetMatchToLobby('decline', `${match.nick} отказался от боя`);
      return;
    }
    if (data.type === 'cancel' && phase === 'incoming') {
      resetMatchToLobby('cancel', `${match.nick} отменил вызов`);
      return;
    }
    if (data.type === 'abort') {
      const msg = phase === 'fighting' ? `${match.nick} покинул бой` : `${match.nick} отменил матч`;
      resetMatchToLobby('abort', msg);
      return;
    }
    if (data.type === 'accept' && phase === 'outgoing') {
      if (!arenaIds.has(data.arena)) return abortMatch('Неизвестная арена');
      match.arena = data.arena;
      enterSelection();
      return;
    }
    if (data.type === 'pick' && phase === 'select') {
      if (typeof data.ready !== 'boolean') return;
      if (match.role === 'host' && data.ready) {
        if (!fighterIds.has(data.fighter)) return abortMatch('Неизвестный боец');
        match.peerFighter = data.fighter;
      }
      match.peerReady = data.ready;
      maybeLaunchMatch();
      return;
    }
    if (data.type === 'start' && phase === 'select' && match.role === 'guest') {
      if (!match.selfReady || data.guestFighter !== match.selfFighter ||
          !fighterIds.has(data.hostFighter) || data.arena !== match.arena) {
        return abortMatch('Выбор бойцов изменился. Предложи бой ещё раз');
      }
      match.peerFighter = data.hostFighter;
      match.peerReady = true;
      launchMatch();
      return;
    }
    if (data.type === 'go' && phase === 'fighting' && match.role === 'guest') {
      emitEvent({ type: 'go', match: cloneMatch() });
    }
  }

  function attachRoom(nextRoom, token) {
    room = nextRoom;
    sendPresence = bindAction(nextRoom, 'presence', token, (data, peerId) => {
      if (typeof data.nick !== 'string' || typeof data.looking !== 'boolean') return;
      const isNew = !peers.has(peerId);
      const peerNick = sanitizeNick(data.nick);
      peers.set(peerId, { nick: peerNick, looking: data.looking && Boolean(peerNick), seenAt: Date.now() });
      if (data.ask === true || isNew) broadcast(peerId);
      if (invite?.role === 'guest' && !invite.hostId && data.host === true) {
        invite.hostId = peerId;
        sendInviteJoin();
      }
      notify();
    });

    sendMatch = bindAction(nextRoom, 'match', token, handleMatchMessage);
    sendNet = bindAction(nextRoom, 'net', token, (data, peerId) => {
      if (phase !== 'fighting' || peerId !== match?.peerId || data.matchId !== match.id) return;
      if (!Number.isSafeInteger(data.seq) || data.seq <= receivedSequence) return;
      if (match.role === 'host' ? !['inp', 'atk', 'dash'].includes(data.k) : !['st', 'end'].includes(data.k)) return;
      receivedSequence = data.seq;
      for (const fn of netListeners) {
        try { fn(data, peerId); } catch (e) { if (window.__errs) window.__errs.push(String(e.stack || e)); }
      }
    });

    roomListeners.push(nextRoom.onPeerJoin(rawPeer => {
      const peerId = extractPeerId(rawPeer);
      if (token !== sessionToken || !peerId) return;
      status = 'connected';
      errorText = '';
      connectedPeers.add(peerId);
      peers.set(peerId, { nick: '', looking: false, seenAt: Date.now() });
      broadcast(peerId, true);
      clearTimeout(retryTimers.get(peerId));
      retryTimers.set(peerId, setTimeout(() => {
        if (token !== sessionToken) return;
        retryTimers.delete(peerId);
        if (connectedPeers.has(peerId)) {
          broadcast(peerId, true);
          if (peerId === invite?.hostId) sendInviteJoin();
        }
      }, 700));
      notify();
    }, { replay: true }));

    roomListeners.push(nextRoom.onPeerLeave(rawPeer => {
      const peerId = extractPeerId(rawPeer);
      if (token !== sessionToken || !peerId) return;
      clearTimeout(retryTimers.get(peerId));
      retryTimers.delete(peerId);
      connectedPeers.delete(peerId);
      peerGone(peerId);
    }));

    // A single failing relay or a third peer must not interrupt a working match.
    if (nextRoom.onError) {
      roomListeners.push(nextRoom.onError(err => {
        if (token !== sessionToken || match || peers.size) return;
        if (err.code === 'relay-failed' && !liveRelayCount()) {
          errorText = 'Нет связи с серверами поиска. Повтори подключение.';
        } else if (err.code === 'peer-connect-failed') {
          errorText = 'Не удалось установить прямое соединение с игроком.';
        } else return;
        status = 'error';
        notify();
      }));
    }

    heartbeatTimer = setInterval(() => {
      if (token !== sessionToken) return;
      pruneStalePeers();
      if (token !== sessionToken) return;
      if (connectedPeers.size > 0) {
        broadcast();
        sendInviteJoin();
      }
      const rc = liveRelayCount();
      if (rc !== null && rc !== lastRelayCount) {
        lastRelayCount = rc;
        if (rc > 0) {
          status = 'connected';
          errorText = '';
        }
        notify();
      }
    }, HEARTBEAT_MS);

    relayCheckTimer = setTimeout(() => {
      if (token !== sessionToken) return;
      lastRelayCount = liveRelayCount() ?? 0;
      notify();
    }, 1200);

    status = 'connected';
    errorText = '';
    lastRelayCount = liveRelayCount() ?? 0;
    if (looking && nick) broadcast(undefined, true);
    notify();
  }

  function teardownRoom() {
    clearRoomTimers();
    const activeRoom = room;
    room = null;
    sendPresence = null;
    sendMatch = null;
    sendNet = null;
    connectedPeers.clear();
    peers.clear();
    for (const unsubscribe of roomListeners.splice(0)) {
      if (typeof unsubscribe === 'function') {
        try { unsubscribe(); } catch {}
      }
    }
    if (activeRoom) {
      try { leavingPromise = Promise.resolve(activeRoom.leave?.()).catch(() => {}); } catch {}
    }
  }

  async function connectRoom(targetRoomId) {
    const token = ++sessionToken;
    teardownRoom();
    currentRoomId = targetRoomId;
    status = 'connecting';
    errorText = '';
    notify();
    try {
      await leavingPromise;
      if (token !== sessionToken) return;
      const mod = await loadTrystero();
      if (token !== sessionToken) return;
      trysteroMod = mod;
      // MQTT signaling avoids Nostr relay rate-limits/filtering;
      // ephemeral identity keeps separate tabs in the same browser as distinct peers.
      const nextRoom = mod.joinRoom({
        appId: APP_ID,
        identity: 'none',
        rtcConfig: RTC_CONFIG,
      }, targetRoomId);
      if (typeof mod.selfId === 'string' && mod.selfId) selfPeerId = mod.selfId;
      attachRoom(nextRoom, token);
      if (typeof nextRoom.getSelf === 'function') {
        nextRoom.getSelf().then(info => {
          if (token !== sessionToken) return;
          const trysteroId = info?.peerId;
          if (trysteroId && trysteroId !== selfPeerId) {
            selfPeerId = trysteroId;
            if (looking && nick) broadcast(undefined, true);
            sendInviteJoin();
            notify();
          }
        }).catch(() => {});
      }
    } catch (err) {
      if (token !== sessionToken) return;
      sessionToken++;
      teardownRoom();
      status = 'error';
      errorText = 'Не удалось подключиться к P2P-сети. Проверь интернет и попробуй снова.';
      if (window.__errs) window.__errs.push(String(err?.stack || err));
      notify();
    }
  }

  async function enter() {
    if ((status === 'connecting' || status === 'connected') && currentRoomId === ROOM_ID) {
      notify();
      return;
    }
    clearChallengeTimer();
    phase = 'lobby';
    match = null;
    invite = null;
    notice = '';
    await connectRoom(ROOM_ID);
  }

  function leave() {
    sessionToken++;
    clearChallengeTimer();
    if (match && phase !== 'finished') {
      sendMatchMsg({ type: 'abort', matchId: match.id }, match.peerId);
    }
    looking = false;
    broadcast();
    teardownRoom();
    currentRoomId = ROOM_ID;
    phase = 'lobby';
    match = null;
    invite = null;
    notice = '';
    status = 'idle';
    errorText = '';
    notify();
  }

  function reconnect() {
    if (match || status === 'idle') return;
    if (invite?.role === 'guest') invite.hostId = null;
    connectRoom(currentRoomId);
  }

  function setProfile(next) {
    notice = '';
    if (typeof next?.nick === 'string') {
      nick = sanitizeNick(next.nick);
      saveNick(nick);
      if (!nick) looking = false;
    }
    if (typeof next?.looking === 'boolean') {
      looking = next.looking && Boolean(nick);
    }
    broadcast(undefined, true);
    notify();
  }

  function startChallengeTimer(expectedPhase, matchId) {
    clearChallengeTimer();
    challengeTimer = setTimeout(() => {
      if (phase !== expectedPhase || match?.id !== matchId) return;
      const incoming = phase === 'incoming';
      sendMatchMsg({ type: incoming ? 'decline' : 'cancel', matchId }, match.peerId);
      resetMatchToLobby('timeout', incoming ? 'Время на ответ истекло' : `${match.nick} не ответил на вызов`);
    }, CHALLENGE_TIMEOUT_MS);
  }

  function challenge(peerId, defaultFighter = 'urban') {
    if (status !== 'connected' || phase !== 'lobby' || !looking || !nick || !fighterIds.has(defaultFighter)) return false;
    const peer = peers.get(peerId);
    if (!peer?.looking) {
      notice = 'Игрок уже не в поиске';
      notify();
      return false;
    }
    notice = '';
    phase = 'outgoing';
    match = makeMatch(newMatchId(), 'host', peerId, peer.nick, defaultFighter);
    startChallengeTimer('outgoing', match.id);
    broadcast();
    sendMatchMsg({ type: 'challenge', matchId: match.id, fromNick: nick }, peerId);
    notify();
    return true;
  }

  function startInviteJoinTimer(code) {
    clearTimeout(challengeTimer);
    challengeTimer = setTimeout(() => {
      if (phase === 'invite_join' && invite?.code === code) {
        resetMatchToLobby('timeout', 'Создатель ссылки не найден или уже вышел');
      }
    }, CHALLENGE_TIMEOUT_MS);
  }

  function createInvite(arenas, defaultFighter = 'urban') {
    if (!nick || phase !== 'lobby' || !fighterIds.has(defaultFighter)) return '';
    const pool = Array.isArray(arenas) && arenas.length ? arenas : ['park'];
    const arena = pool[Math.floor(Math.random() * pool.length)];
    if (!arenaIds.has(arena)) return '';
    const code = newInviteCode();
    notice = '';
    match = null;
    invite = { code, role: 'host', arena, defaultFighter };
    phase = 'invite_wait';
    connectRoom(INVITE_PREFIX + code);
    return code;
  }

  function joinInvite(rawCode, defaultFighter = 'brick') {
    if (phase !== 'lobby' || !fighterIds.has(defaultFighter)) return false;
    const code = normalizeInviteCode(rawCode);
    if (!code) {
      enter();
      return false;
    }
    notice = '';
    match = null;
    const hasNick = Boolean(nick);
    invite = { code, role: 'guest', defaultFighter, requestId: newMatchId(), hostId: null };
    phase = hasNick ? 'invite_join' : 'invite_nick';
    connectRoom(INVITE_PREFIX + code);
    if (hasNick) startInviteJoinTimer(code);
    return true;
  }

  function confirmInviteNick(rawNick) {
    if (phase !== 'invite_nick' || !invite) return false;
    const cleaned = sanitizeNick(rawNick);
    if (!cleaned) return false;
    nick = cleaned;
    saveNick(nick);
    phase = 'invite_join';
    notice = '';
    startInviteJoinTimer(invite.code);
    sendInviteJoin();
    notify();
    return true;
  }

  function cancelInvite() {
    if (phase !== 'invite_wait' && phase !== 'invite_nick' && phase !== 'invite_join') return;
    resetMatchToLobby(null, '');
  }

  function cancelChallenge() {
    if (phase !== 'outgoing' || !match) return;
    sendMatchMsg({ type: 'cancel', matchId: match.id }, match.peerId);
    resetMatchToLobby(null, '');
  }

  function acceptChallenge(arenas, defaultFighter = 'brick') {
    if (phase !== 'incoming' || !match) return;
    const pool = Array.isArray(arenas) && arenas.length ? arenas : ['park'];
    const arena = pool[Math.floor(Math.random() * pool.length)];
    if (!arenaIds.has(arena) || !fighterIds.has(defaultFighter)) return;
    match.arena = arena;
    match.selfFighter = defaultFighter;
    match.selfReady = false;
    match.peerReady = false;
    sendMatchMsg({
      type: 'accept',
      matchId: match.id,
      arena,
    }, match.peerId);
    enterSelection();
  }

  function declineChallenge() {
    if (phase !== 'incoming' || !match) return;
    sendMatchMsg({ type: 'decline', matchId: match.id }, match.peerId);
    resetMatchToLobby(null, '');
  }

  function setPick(fighterId, ready) {
    if (phase !== 'select' || !match) return;
    if (!fighterIds.has(fighterId)) return;
    match.selfFighter = fighterId;
    match.selfReady = Boolean(ready);
    const payload = {
      type: 'pick',
      matchId: match.id,
      ready: match.selfReady,
    };
    // Only send guest fighter to host when ready so opponent pick stays hidden until VS.
    if (match.role === 'guest' && match.selfReady) payload.fighter = match.selfFighter;
    sendMatchMsg(payload, match.peerId);
    maybeLaunchMatch();
  }

  function sendGo() {
    if (phase !== 'fighting' || !match || match.role !== 'host') return;
    sendMatchMsg({ type: 'go', matchId: match.id }, match.peerId);
  }

  function abortMatch(customNotice = '') {
    if (!match || phase === 'finished') return;
    sendMatchMsg({ type: 'abort', matchId: match.id }, match.peerId);
    resetMatchToLobby('abort', customNotice);
  }

  function markFinished() {
    if (phase !== 'fighting') return;
    phase = 'finished';
    notify();
  }

  function finishMatchToLobby() {
    if (phase !== 'finished') return;
    resetMatchToLobby(null, '');
  }

  function subscribe(fn) {
    listeners.add(fn);
    fn(getState());
    return () => listeners.delete(fn);
  }

  function onEvent(fn) {
    eventListeners.add(fn);
    return () => eventListeners.delete(fn);
  }

  function onNet(fn) {
    netListeners.add(fn);
    return () => netListeners.delete(fn);
  }

  let resumeLobby = false;
  addEventListener('pagehide', event => {
    if (status === 'idle') return;
    resumeLobby = event.persisted;
    leave();
    if (resumeLobby) emitEvent({ type: 'aborted', reason: 'pagehide', notice: '' });
  });
  addEventListener('pageshow', () => {
    if (!resumeLobby) return;
    resumeLobby = false;
    enter();
  });

  window.fightOnline = {
    configure,
    normalizeInviteCode,
    markFinished,
    enter,
    leave,
    reconnect,
    setProfile,
    challenge,
    createInvite,
    joinInvite,
    confirmInviteNick,
    cancelInvite,
    cancelChallenge,
    acceptChallenge,
    declineChallenge,
    setPick,
    sendGo,
    sendNet: sendNetMsg,
    abortMatch,
    finishMatchToLobby,
    getState,
    subscribe,
    onEvent,
    onNet,
    debug() {
      return {
        selfPeerId,
        tag: tagFromId(selfPeerId),
        status,
        phase,
        match: cloneMatch(),
        relayCount: liveRelayCount(),
        connectedPeers: [...connectedPeers],
        roomPeers: room && typeof room.getPeers === 'function' ? Object.keys(room.getPeers()) : null,
        peersByClient: Object.fromEntries(peers),
      };
    },
  };
})();
