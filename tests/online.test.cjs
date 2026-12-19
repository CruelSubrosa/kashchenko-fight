'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// Run the production protocol in separate tabs without loading a CDN or opening sockets.
const source = fs.readFileSync(path.join(__dirname, '../src/online.js'), 'utf8')
  .replace('import(url)', 'transport');
const flush = () => new Promise(resolve => setImmediate(resolve));

function network() {
  const rooms = new Map();
  const sent = [];
  function transport(id) {
    return {
      selfId: id,
      joinRoom(config, name) {
        assert.equal(config.identity, 'none');
        const peers = rooms.get(name) || new Map();
        rooms.set(name, peers);
        const info = peerId => ({ peerId, userId: 'user-' + peerId });
        const room = {
          actions: {},
          getSelf: async () => info(id),
          onPeerJoin(fn) { this.join = fn; },
          onPeerLeave(fn) { this.depart = fn; },
          onUserJoin(fn) { this.join = fn; },
          onUserLeave(fn) { this.depart = fn; },
          getPeers: () => Object.fromEntries([...peers].filter(([key]) => key !== id)),
          makeAction(key) {
            return {
              onMessage(fn) { room.actions[key] = fn; },
              send(data, options) {
                const packet = { from: id, key, data, target: options?.target };
                sent.push(packet);
                for (const [other, dest] of peers) {
                  if (other === id || (packet.target && other !== packet.target)) continue;
                  queueMicrotask(() => dest.actions[key](structuredClone(data), info(id)));
                }
                return Promise.resolve();
              },
            };
          },
          async leave() {
            peers.delete(id);
            for (const peer of peers.values()) queueMicrotask(() => peer.depart(info(id)));
          },
        };
        for (const [other, peer] of peers) queueMicrotask(() => {
          peer.join(info(id));
          room.join(info(other));
        });
        peers.set(id, room);
        return room;
      },
    };
  }
  return { transport, sent, rooms };
}

function setup(t) {
  const net = network();
  const clients = [];
  t.after(() => clients.forEach(c => c.leave()));
  function tab(id) {
    const window = { __errs: [] };
    const timers = new Map();
    const context = {
      window, crypto: require('node:crypto').webcrypto, transport: net.transport(id), addEventListener() {},
      setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
      clearTimeout(fn) { timers.delete(fn); },
      setInterval() {}, clearInterval() {},
    };
    vm.runInNewContext(source, context);
    const client = window.fightOnline;
    client.configure({ fighters: ['urban', 'brick', 'flint'], arenas: ['park'] });
    client.setProfile({ nick: id, looking: true });
    clients.push(client);
    t.after(() => assert.deepEqual(window.__errs, []));
    return Object.assign(client, { timers });
  }
  return { ...net, tab };
}

test('only the selected peer can change a match, with a matching ID', async t => {
  const { tab, rooms, sent } = setup(t);
  const a = tab('host'), b = tab('guest'), c = tab('other');
  await Promise.all([a.enter(), b.enter(), c.enter()]);
  await flush();
  assert.equal(a.getState().searchingPeers.length, 2);
  assert.ok(a.challenge('guest'));
  await flush();
  assert.equal(b.getState().phase, 'incoming');
  assert.equal(c.getState().phase, 'lobby');
  const handlers = [...rooms.values()][0].get('host').actions;
  const matchId = a.getState().match.id;
  handlers.presence({ cid: 'guest', nick: 'wrong', looking: true }, { peerId: 'other' });
  handlers.match({ type: 'abort', matchId }, { peerId: 'other' });
  handlers.match({ type: 'abort' }, { peerId: 'guest' });
  assert.equal(a.getState().match.peerId, 'guest');
  b.acceptChallenge(['park']);
  await flush();
  assert.equal(a.getState().phase, 'select');
  a.setPick('urban', true);
  b.setPick('flint', true);
  await flush();
  assert.equal(b.getState().phase, 'fighting');
  const received = [];
  a.onNet(msg => received.push(msg));
  b.sendNet({ k: 'dash', dir: 1 });
  await flush();
  const packet = sent.find(p => p.key === 'net');
  assert.equal(packet.target, 'host');
  assert.equal(received.length, 1);
  handlers.net(packet.data, { peerId: 'guest' });
  handlers.net({ ...packet.data, seq: 100, matchId: 'old' }, { peerId: 'guest' });
  handlers.net({ ...packet.data, seq: 101 }, { peerId: 'other' });
  assert.equal(received.length, 1);
  a.abortMatch();
  await flush();
  assert.equal(b.getState().phase, 'lobby');
});

test('retry, cancel and rapid room changes leave only the current room active', async t => {
  const { tab, rooms } = setup(t);
  const a = tab('guest');
  a.joinInvite('abcdefgh');
  await flush();
  a.reconnect();
  await flush();
  assert.equal(a.getState().phase, 'invite_join');
  assert.ok([...a.timers.values()].some(ms => ms > 20000));
  a.cancelInvite();
  a.createInvite(['park']);
  a.cancelInvite();
  await flush();
  assert.equal(a.getState().phase, 'lobby');
  assert.deepEqual([...rooms].filter(([, peers]) => peers.size).map(([name]) => name), ['kashchenko-lobby']);
  a.leave();
  assert.equal(a.timers.size, 0);
});

test('private invitation retries, third client and independent result screens', async t => {
  const { tab, rooms, sent } = setup(t);
  const a = tab('host'), b = tab('guest'), c = tab('other');
  const code = a.createInvite(['park']);
  await flush();
  b.joinInvite(code);
  await flush();
  assert.equal(b.getState().phase, 'select');
  const join = sent.find(p => p.data.type === 'invite_join');
  rooms.get('kashchenko-inv-' + code).get('host').actions.match(join.data, { peerId: 'guest' });
  assert.equal(sent.filter(p => p.data.type === 'invite_accept').length, 2);
  c.joinInvite(code);
  await flush();
  assert.equal(c.getState().phase, 'lobby');
  a.setPick('urban', true);
  b.setPick('brick', true);
  await flush();
  a.markFinished();
  b.markFinished();
  a.finishMatchToLobby();
  await flush();
  assert.equal(b.getState().phase, 'finished');
  b.finishMatchToLobby();
  await flush();
  assert.equal(b.getState().phase, 'lobby');
});

test('incoming challenge expires even without a cancel packet', async t => {
  const { tab } = setup(t);
  const a = tab('host'), b = tab('guest');
  await Promise.all([a.enter(), b.enter()]);
  await flush();
  a.challenge('guest');
  await flush();
  const expires = [...b.timers].find(([, ms]) => ms === 30000);
  assert.ok(expires);
  expires[0]();
  await flush();
  assert.equal(b.getState().phase, 'lobby');
  assert.equal(a.getState().phase, 'lobby');
});

test('reject invalid arena and fighter IDs before entering the next phase', async t => {
  const { tab, rooms } = setup(t);
  const a = tab('host'), b = tab('guest');
  await Promise.all([a.enter(), b.enter()]);
  await flush();
  const handlers = rooms.get('kashchenko-lobby').get('host').actions;
  assert.ok(a.challenge('guest'));
  await flush();
  handlers.match({ type: 'accept', arena: 'constructor', matchId: a.getState().match.id }, { peerId: 'guest' });
  await flush();
  assert.equal(a.getState().phase, 'lobby');
  assert.equal(b.getState().phase, 'lobby');
  assert.ok(a.challenge('guest'));
  await flush();
  b.acceptChallenge(['park']);
  await flush();
  a.setPick('urban', true);
  handlers.match({ type: 'pick', ready: true, fighter: '__proto__', matchId: a.getState().match.id }, { peerId: 'guest' });
  await flush();
  assert.equal(a.getState().phase, 'lobby');
  assert.equal(b.getState().phase, 'lobby');
});

test('a guest entering a nickname can recover when the inviter leaves', async t => {
  const { tab } = setup(t);
  const a = tab('host'), b = tab('guest');
  b.setProfile({ nick: '' });
  for (const raw of ['', 'abc!', 'abcd-efgh', 'abcdefgh9', '01234567', null]) {
    assert.equal(b.normalizeInviteCode(raw), '');
  }
  const code = a.createInvite(['park']);
  assert.ok(b.joinInvite(code.toUpperCase()));
  await flush();
  assert.equal(b.getState().phase, 'invite_nick');
  assert.equal(a.getState().phase, 'invite_wait');
  a.cancelInvite();
  await flush();
  assert.equal(b.getState().phase, 'lobby');
  assert.equal(b.getState().status, 'connected');
});
