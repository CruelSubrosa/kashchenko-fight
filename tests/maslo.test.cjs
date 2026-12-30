'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const art = read('src/art.js');
const context = vm.createContext({
  window: {},
  Path2D: class { rect() {} },
  DOMMatrix: class { inverse() { return this; } },
});
vm.runInContext(art, context);
const {sprites, animations} = context.window.fightArt;
const poses = animations.maslo;

test('Maslach preserves original attack timings and world-space hit boxes', () => {
  // Startup, active, recovery and hit box including the frame offset.
  for (const [id, startup, active, recovery, box] of [
    [200,5,5,10,[70,-390,240,-340]],
    [220,11,6,9,[76,-390,256,-330]],
    [230,7,8,6,[55,-375,200,-170]],
    [250,7,5,10,[65,-175,340,-105]],
    [260,12,6,15,[65,-345,305,-270]],
  ]) {
    const ticks = Array.from(poses[id]).flatMap(({time,box,x,y}) =>
      Array(time).fill(box && [box[0]+x, box[1]+y, box[2]+x, box[3]+y]));
    assert.deepEqual(ticks, [...Array(startup).fill(null), ...Array(active).fill(box),
      ...Array(recovery).fill(null)], String(id));
  }
});

test('Maslach rotates through the right cross and retracts the low kick in order', () => {
  const strikes = id => Array.from(poses[id]).filter(f => f.key === 'maslo-strikes')
    .map(f => [f.sx, f.sy]);
  assert.deepEqual(strikes(220), [[0,0],[512,0],[1024,0],[512,0],[0,0]]);
  assert.equal(poses[220].find(f => f.box).sx, 1024);
  assert.deepEqual(strikes(250), [[0,512],[512,512],[1024,512],[1024,512],[512,512],[0,512]]);
  const kick = poses[250].find(f => f.box);
  assert.deepEqual([kick.key,kick.sx,kick.sy], ['maslo-poses',778,558]);
});

test('Preload retains all previously registered animation keys still in use', () => {
  const base = vm.runInNewContext(art.split('\n')[0], {window:{}}).sprites;
  for (const actions of Object.values(animations)) {
    for (const {key} of Object.values(actions).flat()) {
      if (base[key]) assert.ok(sprites[key], key);
    }
  }
  assert.ok(sprites['flint-0-15']);
  const keys = new Set(Object.values(poses).flat().map(frame => frame.key));
  keys.add('maslo-9000-2');
  assert.deepEqual(new Set(Object.keys(sprites).filter(key => key.startsWith('maslo-'))), keys);
  assert.ok(fs.existsSync(path.join(__dirname, '..', sprites['maslo-9000-2'].url)));
});

test('Maslach sheets contain all 59 distinct crops inside the WebP bounds', () => {
  const crops = new Set();
  const checked = new Set();
  for (const frame of Object.values(poses).flat()) {
    const {url, w, h} = sprites[frame.key];
    if (!checked.has(url)) {
      const file = fs.readFileSync(path.join(__dirname, '..', url));
      if (url.endsWith('.webp')) {
        const header = file.toString('ascii', 8, 16);
        if (header === 'WEBPVP8X') {
          assert.equal(file.readUIntLE(24, 3) + 1, w);
          assert.equal(file.readUIntLE(27, 3) + 1, h);
        } else {
          assert.equal(header, 'WEBPVP8L');
          const bits = file.readUInt32LE(21);
          assert.equal((bits & 0x3fff) + 1, w);
          assert.equal(((bits >> 14) & 0x3fff) + 1, h);
        }
      }
      checked.add(url);
    }
    assert.ok(url.endsWith('.webp'));
    assert.ok(frame.width > 0 && frame.height > 0);
    assert.ok(frame.sx >= 0 && frame.sx + frame.width <= w);
    assert.ok(frame.sy >= 0 && frame.sy + frame.height <= h);
    crops.add([frame.key,frame.sx,frame.sy].join('/'));
  }
  assert.equal(crops.size, 59);
  assert.equal(checked.size, 11);
});

const game = read('src/game.js');
const section = (start, end) => game.slice(game.indexOf('function ' + start + '('),
  game.indexOf('function ' + end + '('));

for (const fly of [true,false]) {
  test('Maslach holds both original final poses after ' + (fly ? 'KO' : 'timeout'), () => {
    const winner = {name:'maslo', action:fly ? 0 : 180, time:0};
    const loser = {name:'maslo', action:fly ? 5030 : 5150, time:0, x:500, y:0, vy:fly ? -9.8 : 0};
    const ko = {winner, loser, vx:0, landed:!fly, bounced:!fly, layTicks:0};
    const drawn = new Set();
    const noop = () => {};
    const env = vm.createContext({
      ko, fighters:[winner,loser], sparks:[], animations, sprites, mode:'versus', selectedLocation:'arena',
      currentBounds:()=>[0,1000], currentGround:()=>600, isOnlineHost:()=>false,
      updateCamera:noop, finishMatch:noop, audio:new Proxy({}, {get:() => noop}),
      ROSTER:{maslo:{}}, artScale:.68, hitstop:0,
      ctx:{save:noop, restore:noop, translate:noop, scale:noop, clip:noop,
        drawImage:(_,sx,sy) => drawn.add(sx + '/' + sy)},
      drawSprite:key => drawn.add(key),
    });
    vm.runInContext(section('move','localInputState') + section('updateKo','tickTournamentOverlay')
      + section('transformSprite','roundRectPath'),env);
    for (let t=0; env.ko && t<220; t++) {
      env.updateKo();
      env.drawFighter(loser);
      env.drawFighter(winner);
    }
    assert.equal(env.ko,null);
    assert.ok(drawn.has('420/530') && drawn.has('1004/530'));
    assert.equal(drawn.has('376/1066'), !fly);
    drawn.clear();
    env.drawFighter(winner);
    env.drawFighter(loser);
    assert.deepEqual(drawn,new Set(['1234/0','734/1066']));
  });
}

test('Arena sign gives Maslach victory priority in a mirror match', () => {
  const env = vm.createContext({selectedLocation:'arena', ko:null});
  vm.runInContext(section('arenaSign','drawArenaSleeve'), env);
  assert.equal(env.arenaSign(), null);
  const result = env.ko = {winner:{name:'urban'}, loser:{name:'maslo'}, landed:false};
  assert.equal(env.arenaSign(), null);
  result.landed = true;
  assert.equal(env.arenaSign(), 'loss');
  result.winner.name = 'maslo';
  assert.equal(env.arenaSign(), 'win');
  result.loser.name = 'brick';
  assert.equal(env.arenaSign(), 'win');
  env.selectedLocation = 'park';
  assert.equal(env.arenaSign(), null);
  env.selectedLocation = 'arena';
  result.winner.name = 'urban';
  assert.equal(env.arenaSign(), null);
});

test('Atlas transforms mirror and rotate around the anchor before clipping', () => {
  const calls = [];
  const ctx = {};
  for (const op of ['translate','scale','rotate','clip']) ctx[op] = (...args) => calls.push([op,...args]);
  const env = vm.createContext({ctx, artScale:.5});
  vm.runInContext(section('transformSprite','drawAtlasCell'), env);
  env.positionAtlasFrame({x:4,y:8,centerX:25,footY:90,flip:'HV',rotation:.3,outline:'mask'}, -1, 3);
  assert.deepEqual(calls, [
    ['translate',-2,4], ['scale',1.5,-1.5], ['rotate',.3], ['translate',-25,-90], ['clip','mask'],
  ]);
});

test('Arena sleeves sample the same sweater region at different resolutions', () => {
  const image = {};
  const samples = [];
  let gradients = 0;
  const noop = () => {};
  const ctx = {save:noop,restore:noop,translate:noop,rotate:noop,clip:noop,fillRect:noop,
    createLinearGradient() { gradients++; return {addColorStop:noop}; },
    drawImage:(_, ...args)=>samples.push(args.slice(0,4).map(Math.round))};
  const env = vm.createContext({ctx, Path2D:class {}, roundRectPath:noop,
    sprites:{'arena-girl':{...sprites['arena-girl'],image}}});
  vm.runInContext(game.slice(game.indexOf('const ARENA_SLEEVE_SHADE'), game.indexOf('function drawArenaGirl(')), env);
  for (const scale of [1,2]) {
    image.naturalWidth = 783 * scale;
    image.naturalHeight = 2007 * scale;
    env.drawArenaSleeve(10,20,30,40);
  }
  assert.equal(gradients, 1);
  assert.deepEqual(samples, [[216,670,174,106],[432,1340,348,212]]);
});

test('Heavy hits, low blocks, and crouch hits use dedicated reactions for all four fighters', () => {
  const box = {left:0,top:0,right:10,bottom:10};
  const env = vm.createContext({
    hurtBox:()=>box, currentBounds:()=>[0,1000], isOnlineHost:()=>false,
    ticks:1, sparks:[], hitstop:0, audio:{playHit(){}}, LOCATIONS:{arena:{}}, selectedLocation:'arena',
  });
  vm.runInContext(game.slice(game.indexOf('const AIR_KICK ='),game.indexOf('const CPU_PROFILES ='))
    + section('move','framesFor') + section('strike','resetTournamentSession'), env);
  for (const name of ['urban','brick','flint','maslo']) {
    for (const [action,block,crouch,expected] of [
      [200,false,false,5000], [220,false,false,5002],
      [200,false,true,5020], [220,false,true,5022],
      [220,true,false,150], [250,true,true,151],
    ]) {
      const victim = {name,block,crouch,hp:1000,x:500,action:0};
      env.strike({name:'maslo',facing:1},victim,box,action);
      assert.equal(victim.action,expected,name);
      assert.ok(animations[name][expected].length);
    }
  }
});
