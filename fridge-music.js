/*
 * fridge.run background music - songs played live, not recordings (Mail #15).
 *
 * Each song is a few step patterns (16 steps a bar) for synthesized instruments - bongos, congas, djembe and
 * jungle toms, shaker, clave, kalimba, marimba, bass, pad; a rock kit (snare, hats, crash) and synth bass, horn and
 * brass for darker songs; boom, crack, distorted lead, didgeridoo drone and gulls for industrial ones; harpsichord, guzheng,
 * koto, taiko, boop, FM bell, cyber pad, pulse arp and a fridge hum for the cyber-ambient ones; electric piano, piano,
 * strings, vibraphone, pluck, supersaw, house stab, upright and Reese bass, ride, brush, rim, tambourine and a break snare
 * for the city ones; a clean sub, a moving Reese, three growl basses, a riser and a hard kit for neurofunk (a voice with `chord` plays a chord on each note) - and a seed. A small Web Audio sequencer plays them
 * with seeded variations and a fill every fourth bar; parts named smp_<id> play short samples (see 'samples' below) (song.mix sets a part's volume, song.echo sends parts to one shared tempo echo), so a song never repeats exactly. No audio files.
 *
 *   <script src="https://fridge.run/fridge-music.js" defer></script>        off until you turn it on (go.fridge.run)
 *   <script src="/fridge-music.js" data-autostart defer></script>           on unless you turned it off (fridge.run)
 *   <script src="..." data-engine-only defer></script>                      the engine without the player (the music page)
 *
 * The player is a small round button while you browse; it opens on hover or tap: play, the song list, next, and one
 * speaker button (mute) with a vertical volume slider. Songs saved on the music page (go.fridge.run/music) join the
 * list on that site. Each site remembers its own choice in localStorage; nothing is sent anywhere.
 * window.FridgeMusic is the engine: { songs, instruments, start(song), stop(), setVolume(v), onStep(fn), onSong(fn), resolve,
 *   songById(id), setLevel(x), noteName(song, degree), genres, familyOf(song), shelved(song), shortTitle(song) }. Every song names a
 *   `genre`; the genres fall into families (City, Drum and bass, Electronic, Ambient, Hip-hop, Industrial & rock, Jungle & dub), which
 *   are the sections of the player's song list.
 * Songs may span several bars (a part's pattern is 16 steps per bar; shorter patterns repeat), may name `layers`
 * (part -> the intensity it needs, 0..1.5, see setLevel) and `bpmRise` (extra BPM at full intensity), and may set
 * `bed: true` for a continuous drone, `player: false` to stay off the little player (music page only), and
 * `movements` - a song in parts (owner 2026-11-12): a list of complete sections, each with its own bars, parts, key and
 * tempo, an optional `name`, and `repeat` (1-16: play it that many times before the next movement). The player shows
 * the song once; the engine plays movement after movement and wraps round. `repeat` works on a plain song too.
 * A movement's `was` keeps the id it had when it was a song of its own, so old links still find it. Legacy:
 * `next` (a song id) to play on into that song when it ends - songs linked into parts - and `shift` (semitones per
 * bar, e.g. [0, 0, 0, -5]) to move a bar's notes into another key, for breakdowns. A song is 1-16 bars (two 8-bar sections at most; link songs for more); `tempo` (BPM
 * per bar) lets a song speed up or slow down section by section, and `sections` ({bar index: name}) names its parts.
 * `lfo` (part -> {rate, shape, depth, open, bite}) wobbles a melodic part in time, step by step, and `pump` (part -> 0..1)
 * ducks a part under the kick (both 2026-12-31; see lfoChain and pumpNode).
 * `keys` ({part: {root, scale}}) gives a part its own key (scales include 'chromatic' for melodies outside any mode).
 * Wet sounds (all optional): `space` (part -> 0..0.6, a send to one dark reverb, built only when used), `glitch`
 * (sample part -> 0..1, a pitched-down, stuttered echo made from the sample itself), and the shared echo's
 * `echoTime` (steps, default 3: a dotted eighth), `echoFeedback` (0..0.8, default 0.38) and `echoTone` (Hz, default 2600). One engine for every fridge sound: fridge.run, go.fridge.run/music and the
 * Lucky Monkey game (its jungle music is the song `lucky-monkey-jungle`, driven by the game's threat level).
 */
(function () {
  'use strict';
  if (window.FridgeMusic) return;                        // included twice: still one engine

  var me = document.currentScript;
  var AUTOSTART = !!(me && me.hasAttribute('data-autostart'));
  var ENGINE_ONLY = !!(me && me.hasAttribute('data-engine-only'));
  var AC = window.AudioContext || window.webkitAudioContext;
  var KEY = 'fridge.music', SONGS_KEY = 'fridge.music.songs';

  // ---- songs: x = accent, o = soft, d = double (a hit, then another half a step later), . = rest; melodic lines use scale degrees 1-9, - holds, . rests ---------------
  var BUILT_IN = [
    // A A', bars 5-6 lifted a 4th, a bongo build, a turnaround
    {id: 'jungle-run', artist: 'fridge.run', genre: 'Jungle', title: 'Jungle Run', mood: 'bongos, easy', bpm: 96, root: 57, scale: 'minor-pent', seed: 11, bars: 8, ghosts: 0.8, shift: [0,0,0,0,5,5,0,0], mix: {bongo_hi: 0.8, shaker: 0.7, conga: 0.85}, echo: {kalimba: 0.22}, space: {kalimba: 0.22, bass: 0.05}, parts: {
      bongo_hi: 'x..o..x.x..o.x..x..o..x.x..o.x..x..o..x.x..o.x..x..o..x.x..o.x..x..o..x.x..o.x..x..o..x.x..o.x..x.xox.xox.xoxxxxx..o..x.x..o....',
      bongo_lo: '..x...x...x...xo..x...x...x...xo..x...x...x...xo..x...x...x...xo..x...x...x...xo..x...x...x...xo..x...x...x.x.xx..x...x.........',
      conga: 'x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...o.x.x...oooo',
      shaker: 'oxoxoxoxoxoxoxox',
      kick: 'x.......x..x....x.......x..x....x.......x..x....x.......x..x....x.......x..x....x.......x..x....x...x...x...x...x.......x.x.x.x.',
      bass: '1...1.3.5...4.3.1...1.3.5...4.3.4...4.5.6...5.4.1...1.3.5...2.1.1...1.3.5...4.3.1...3...4...5...1.1.3.3.4.4.5.5.1.......5...4.2.',
      kalimba: '5.3.1...5.6.5...5.3.1...3.2.1...6.5.6.8.7...6.5.5.6.5.3.2...1...1.3.5...5.6.5...6.5.3...2.3.1...5.5.6.6.8.8.9...8...6...5...3.2.'}},
    // i-IV-i-v under the marimba, pad chords, kalimba sparkles, a djembe fill; canopy birds (samples, where the site has them)
    {id: 'canopy-drums', artist: 'fridge.run', genre: 'Jungle', title: 'Canopy Drums', mood: 'congas and djembe', bpm: 84, root: 55, scale: 'dorian', seed: 23, bars: 8, ghosts: 0.7, mix: {djembe: 0.85, bongo_hi: 0.75, smp_robin: 0.55, smp_chickadee: 0.5}, echo: {kalimba: 0.3, marimba: 0.12, smp_robin: 0.15, smp_chickadee: 0.15}, space: {marimba: 0.18, kalimba: 0.25, pad: 0.3, smp_robin: 0.25, smp_chickadee: 0.25}, parts: {
      djembe: 'x..x..x...x.x...x..x..x...x.x...x..x..x...x.x...x..x..x...x.x...x..x..x...x.x...x..x..x...x.x...x..x..x...x.x...x.xxx.x.xxxxx.xx',
      conga: '.o..x..o.o..x..o',
      bongo_hi: '...o...o...o..oo...o...o...o..oo...o...o...o..oo...o...o...o..oo...o...o...o..oo...o...o...o..oo...o...o...o..oooooo...o...ooooo',
      shaker: 'o.o.o.o.o.o.o.o.',
      bass: '1.....1.4.....5.1.....1.4.....5.4.....4.6.....5.4.....4.3.....2.1.....1.4.....5.1.....1.4.....5.5.....5.7.....5.4.....4.5...7.5.',
      marimba: '1.3.5.3.2.4.6.4.1.3.5.3.2.4.6.4.4.6.8.6.3.5.7.5.4.6.8.6.5.4.3.2.1.3.5.8.5.3.2.4.6.5.4.3.2.4.6.4.5.7.9.7.5.7.9.7.8.7.6.5.4.3.2...',
      pad: '1-------------------------------4-------------------------------1-------------------------------5---------------4---------------',
      kalimba: '................................................................8.......9...............6...5...9.......8.......................',
      smp_robin: '......x.........................................................................................................................',
      smp_chickadee: '............................................................................................x...................................'}},
    // storm, a breakdown (drone, marimba lament), a thunder build into the crash
    {id: 'rain-dance', artist: 'fridge.run', genre: 'Jungle', title: 'Rain Dance', mood: 'heavy jungle drums', bpm: 100, root: 52, scale: 'phrygian', seed: 37, bars: 8, ghosts: 0.8, mix: {shaker: 0.6, clave: 0.8, tom_hi: 0.85}, echo: {marimba: 0.3}, space: {marimba: 0.2, pad: 0.3, tom_lo: 0.08}, parts: {
      tom_lo: 'x..x..x.x..x..x.x..x..x.x..x..x.x..x..x.x..x..x.x..x..x.x..x..x.x...............x.......x.......x..x..x.x..x..x.x.x.x.x.dxdxdxdd',
      tom_hi: '..o...o...o.o.o...o...o...o.o.o...o...o...o.o.o...o...o...o.o.o.........................o...o.....o...o...o.o.o...o.o.o.o.o.dddd',
      djembe: 'x.x...x.x.x...x.x.x...x.x.x...x.x.x...x.x.x...x.x.x...x.x.x...x.........................x.x.x.x.x.x...x.x.x...x.x.x.x.x.x.x.xxxx',
      kick: 'x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...............x.......x.......x...x...x...x...x...x...x...x...',
      shaker: 'ooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo.o.o.o.o.o.o.o.o.o.o.o.o.o.o.o.oooooooooooooooooooooooooooooooo',
      clave: 'x..x..x...x.x...x..x..x...x.x...x..x..x...x.x...x..x..x...x.x...................................x..x..x...x.x...x..x..x...x.x...',
      crash: '................................................................................................x...............................',
      bass: '1..1..1.1..2..1.1..1..1.1..2..1.1..1..1.1..2..3.2..2..2.2..3..2.1...............1.......2.......1..1..1.1..2..1.1.1.1.1.2.2.3.2.',
      pad: '................................................................1-------------------------------................................',
      marimba: '................................................................5...6...5...3...2...3...2...1...................................'}},
    // an 8-bar kalimba tune over pad chords; bongos join halfway
    {id: 'night-market', artist: 'fridge.run', genre: 'Ambient', title: 'Night Market', mood: 'clave and kalimba', bpm: 80, root: 60, scale: 'major-pent', seed: 41, bars: 8, ghosts: 0.6, mix: {shaker: 0.75, clave: 0.85}, echo: {kalimba: 0.32}, space: {kalimba: 0.25, pad: 0.3}, parts: {
      clave: 'x..x..x...x.x...',
      bongo_lo: 'x.....x.x.......',
      shaker: '.o.o.o.o.o.o.o.o',
      bongo_hi: '....................................................................o.......o..o....o.......o..o....o.......o..oo.o.o..oo.o.oooo',
      kalimba: '1.3.5.6.5.3.2...1.3.5.6.8.6.5...5.6.8.9.8.6.5...3.5.3.2.1.......6.5.6.8.6.5.3...2.3.5.3.2.1.2...1.3.5.6.5.3.2...3.2.1.......1...',
      bass: '1...5...6...4...1...5...6...4...6...5...4...5...1...4...5.......6...4...5...1...2...4...5...4...1...5...6...4...4...5...1...5...',
      pad: '1-------4-------1-------4-------6-------4-------1-------5-------6-------4-------2-------5-------1-------4-------4-------5-------'}},
    // a marimba melody over pad chords, a soft bass, kalimba drops; a mourning dove and small birds (samples)
    {id: 'panda-trail', artist: 'fridge.run', genre: 'Ambient', title: 'Panda Trail', mood: 'gentle toms', bpm: 68, root: 57, scale: 'minor', seed: 7, bars: 8, ghosts: 0.5, mix: {bass: 0.6, smp_mourning_dove: 0.5, smp_chickadee: 0.45, smp_song_sparrow: 0.45}, echo: {marimba: 0.2, kalimba: 0.4, smp_mourning_dove: 0.2, smp_chickadee: 0.25, smp_song_sparrow: 0.25}, space: {marimba: 0.2, kalimba: 0.25, pad: 0.3}, parts: {
      tom_lo: 'x.......o.......',
      tom_hi: '....o.......o..o....o.......o..o....o.......o..o....o.......o..o....o.......o..o....o.......o..o....o.......o..o....o...o.o.o..o',
      shaker: 'o...o...o...o...',
      marimba: '5.....3.....1...5.....6.....5...3.....4.....5...6.....5.....3...8.....7.....5...6.....5.....3...4.....3.....2...5...............',
      pad: '1-------6-------1-------6-------4-------5-------6-------5-------1-------6-------4-------3-------4-------5-------5-------5-------',
      bass: '1.......6.......1.......6.......4.......5.......6.......5.......1.......6.......4.......3.......4.......5.......5.......5.......',
      kalimba: '....................................................................8.......9...........6...........4.......5...................',
      smp_mourning_dove: '....x...........................................................................................................................',
      smp_chickadee: '........................................x...............................................................o.......................',
      smp_song_sparrow: '......................................................................x.........................................................'}},
    // slow pad chords, sparse kalimba with a long echo
    {id: 'cellar-light', artist: 'fridge.run', genre: 'Ambient', title: 'Cellar Light', mood: 'ambient', bpm: 68, root: 50, scale: 'dorian', seed: 3, bars: 8, echo: {kalimba: 0.45}, parts: {
      pad: '1-------------------------------4-------------------------------6---------------5---------------1-------------------------------',
      kalimba: '5.......3...2...........1.......6.......5...4...........2.......7.......6...5...4...........3...5.......3...2...1...............',
      tom_lo: 'o...............',
      bass: '1.......5.......1.......5.......4.......4.......4.......3.......6.......5.......5.......5.......1.......5.......1.......1.......'}},
    // Lucky Monkey (the game): jungle at night. A drone and birds, growing into shaker, bongos, marimba over
    // Am-F-C-G, a cuica and a low tom as the threat rises. The game sets the intensity with setLevel (0..1.5).
    {id: 'lucky-monkey-jungle', artist: 'Lucky Monkey (the game)', genre: 'Game', title: 'Lucky Monkey: Jungle at Night', mood: 'the game: drone and birds into a groove', game: 'luckymonkey',
      // Note for note from the game: Am-F-C-G marimba (rows F4..G5, so F lydian = A minor's notes), straight time,
      // no variations (exact), the game's own voices (lm_*), a drone on A (bedRoot) at the game's loudness.
      bpm: 92, bpmRise: 20, root: 53, scale: 'lydian', seed: 5, bars: 4, bed: true, bedRoot: 57, bedGain: 3.5, exact: true,
      layers: {birds: 0.01, lm_shaker: 0.3, lm_bongo_lo: 0.45, lm_bongo_hi: 0.45, lm_marimba: 0.6, cuica: 0.7, lm_tom: 0.9}, parts: {
      birds: 'o...............o...............o...............o...............',
      lm_shaker: 'o.x.o.x.o.x.o.x.', lm_bongo_lo: 'x....x..x....x..', lm_bongo_hi: '...x..x...x...xx',
      lm_marimba: '3...7...5...7.3.1...5...3...5.1.5...9...7...9.5.2...6...4...6.2.',
      cuica: '......x.......o.', lm_tom: 'x.......x.......'}},
    // Kaon (Half-Life, Kelly Bailey): a cover, transcribed note for note from bars 2-9 of a fan MIDI (the main loop;
    // the bridge and the intro are left out). E phrygian, 180 BPM, straight. 
    {id: 'kaon', artist: 'Kelly Bailey (Half-Life)', genre: 'Industrial', title: 'Kaon (Half-Life cover)', mood: 'industrial, fast',
      bpm: 180, root: 52, scale: 'phrygian', seed: 9, bars: 8, exact: true, parts: {
      tom_lo: 'x...x.........x.....x...........x...x.........x.....x...........x...x.........x.....x...........x...x.........x.....x...........',
      snare: 'o.o.o.o.x.o.o.o.o.o.o.o.x.o.o.o.o.o.o.o.x.o.o.o.o.o.o.o.x.o.o.o.o.o.o.o.x.o.o.o.o.o.o.o.x.o.o.o.o.o.o.o.x.o.o.x.xxx.o.x.xxx.o.x.',
      hat: 'x.x.x.x.x.x.x.x.',
      hat_open: 'x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x.x.',
      crash: 'o.......o.....o.....o...o.......',
      synth_bass: '1...1...1.....2.....1...2...1...1...1...1.....3.....1...4...1...1...1...1.....2.....1...2...1...3...3...3.....4.....2...4...2...',
      horn: '1...1.......1...2...1...2...1...1...2.......1...2...1...2...1...1...1.......1...2...1...2...1...1...2.......4...2...4...2...4...',
      brass: '1...1...1...1...2...1...2...1...1...1...2...1...2...1...2...1...1...1...1...1...2...1...2...1...1...1...2...1...4...2...4...2...',
      pad: '1-------------------------------------------------------------------------------------------------------------------------------'}},
    // Control (Metro Station cover): an 8-bar loop - the keyboard riff (an E pedal under A-C-E, then the E-F rock), the
    // chorus power-chord line and Am-C-F-E roots, from fan tabs, with Kalimba doubling the riff an octave up; written as a MIDI file and brought in with the music
    // page's MIDI import (A minor, written as D dorian so the riff fits the note rows).
    {id: 'control-cover', artist: 'Metro Station', genre: 'Synth-pop', title: 'Control (Metro Station cover)', mood: 'synth-pop, bright',
      bpm: 95, root: 62, scale: 'dorian', seed: 3, bars: 8, exact: true, parts: {
      kick: 'x.......x.x.....x.......x.x.....x.......x.x.....x.......x.x.....x...x...x...x...x...x...x...x...x...x...x...x...x.......x.x.....',
      snare: '....x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......xodo',
      hat: 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x...x...x...x...x...x...x...x...x...x...x...x...x.x.x.x.x.x.x.x.',
      hat_open: '..................................................................o...o...o...o...o...o...o...o...o...o...o...o.................',
      crash: 'x...............................................................x...............................................................',
      horn: '25252729232323272525272924242523252527292323232725252729242425237.7.4.4.3.3.2.2.1.2.1.2.6.7.6.7.7.7.4.4.3.3.2.2.2525272923232327',
      kalimba: '2525272923232327252527292424252325252729232323272525272924242523................................................2525272923232327',
      synth_bass: '5.5.5.5.5.5.5.5.7.7.7.7.7.7.7.7.3.3.3.3.3.3.3.3.2.2.2.9.2.2.2.9.7.7.4.4.3.3.2.2.1.2.1.2.6.7.6.7.7.7.4.4.3.3.2.2.2.2.2.2.2.2.2.2.',
      pad: '7---------------9---------------5---------------6---------------9-------8-------7-------6-------9-------8-------6---------------'}},
    // Disrupted Distillation: an original industrial piece (C# phrygian, 99 BPM), three linked parts (a loop).
    {id: "disrupted-distillation", artist: "fridge.run", genre: "Industrial", title: "Disrupted Distillation", mood: "industrial, didgeridoo", movements: [
      {name: "Part 1", was: "disrupted-distillation", bpm: 99, root: 49, scale: "phrygian", seed: 17, bars: 16, exact: true, parts: {
        boom: "x.......x.x.....x.....x...x.x...x.......x.x.....x...............x.......x.x.....x.....x...x.x...x.......x.x.....x.......x...x.x.x.......x.x.....x.....x...x.x...x.......x.x.....x...............x.......x.x.....x.....x...x.x...x...x...x.x.....x...x...x.x.xxxx",
        crack: "....x.......x.......x.......x.......x.......x...........x...........x.......x.......x.......x.......x.......x.......x...x.d.dxdx....x.......x.......x.......x..o....x.......x.......................x.......x.......x.......x.o.....x.......x.......x...x.x.dxdx",
        pound: "......o...............o..d....................o.......................o...............d..o...x....o.......o..o..o...o...o.o.dxdd......o.......o...o...o.d.....o.......o...o...o.........o.........o...o.......o.d.....o...o.d.....o...o.o...o...o.o.o.o.d.d.dxdd",
        clank: "..o...x....o.x....o...x..o...x.o..o...x....o.x........x...........o...x....o.x....o...x..o...x.o..o...x....o.x....o...x...o.x.xx..o...x....o.x....o...x..o...x.o..o...x....o.x....o.....o.........o...x....o.x....o...x..o...x.o..o...x....o.x....o...x.o.x.x.xx",
        crash: "x...............................................................o...............................................................x...............................................................o...............................................................",
        drop: "................................................x...............................................................................................................................x...............................................................................",
        steam: "........................................................x...............................................................................................................................................................x.......................................",
        didge: "1---------------1-------1---1---1-----1-----1---................1---------------1-------1-1-1-1-1-----1-----1-1-1---1---1-1-11111-------2-------1---1---3---1---1-1-1-2-1-----4-................1-------1-1-1-1-2-------1-------1---3---4---3---1-1-1-1-1-1-1111",
        didge_deep: "................................................1---------------................................................................................................................1---------------................................................................",
        didge_toot: "............................5.............................................................5.........5.........6...5.................................5.......6.......................................................5...7...5...................................",
        buzz_pad: "1-------------------------------2---------------................1-------------------------------2---------------4---------------2-------------------------------1---------------................4---------------5---------------4-------2-------1---------------",
        gulls: "........................................o...............................................................o...............................................................................................o......................................................."}},
      {name: "Pressure", was: "disrupted-distillation-2", bpm: 99, root: 49, scale: "phrygian", seed: 18, bars: 16, exact: true, shift: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0], parts: {
        boom: "x.........x.....x.........x.....x.........x.....x.........x...x.x.........x.....x.........x.....x.........x.....x...x...x...x.x.x.x.....x.x.....x.x.....x.x.....x.......x.......................x.x.....x.x.....x.x.....x.x.....x...x...x...x...x.x.x.x.xxxxxxxx",
        crack: "........x...............x...............x...............x.....x.........x...............x...............x...............x...x.x.....x.......x.......x.......x.......x.......x.......................x.......x.......x.......x.......x...x...x...x.x.x.x.dxdxdxdx",
        pound: "...o......o........o......o..o.....o......o........o..d...o..o.o...o......o........o......o..o.....o......o........o..d...o..o.oo..o..o...o..o..o..o..o...o..o..o...o...o...o...................o..o..o...o..o..o..o..o.d.o..o..o.o.o.o.o.o.o.o.dddddddddddddddd",
        clank: "..o.....x.....o.......o.x.....o...o.....x.....o...o...o.x.o...o...o.....x.....o.......o.x.....o...o.....x.....o...o...o.x.o...o...o...x....o.x....o...x..o...x.o..o...x....o.x....................o...x....o.x....o...x..o...x.o..o...x....o.x..x.x.x.x.x.x.xxxx",
        crash: "x...............................................................o...............................................................x...............................................................x...............................................................",
        drop: "................................................................................................................................................................................x...............................................................................",
        steam: "........x...............................................................................................................x.......................................................x...............................................................................",
        didge: "1-------------------------------1-------1-------1---1---1-1-1---1-------------------------------2-------1-------1-1-1-1-2-2-2-2-1---1-1-1---1-1-1---1-1-1---4-3-1---1-1-1---1-1-................1---1-1-1---1-1-2---2-2-2---1-1-1-1-1-1-3-3-4-4-5-5-4-4-3-3-2-11",
        didge_deep: "................................................................................................................................................................................1---------------................................................................",
        didge_toot: "....5.......5.......5...6...5...........5...........................6.......6.......6...7...6...........8...................................................5...........................5...................................6...................................",
        buzz_pad: "1-------------------------------2---------------1---------------1-------------------------------4---------------2---------------1-------2-------1-------4-------5-------4-------................1-------2-------1-------4-------5-------------------------------",
        gulls: "............................................................o.......................................................................................................................o.......o..................................................................."}},
      {name: "Blowout", was: "disrupted-distillation-3", bpm: 99, root: 49, scale: "phrygian", seed: 19, bars: 8, exact: true, parts: {
        boom: "................................................................x...............x.......x.......x...x...x...x...x.x.x.x.x.x.xxxx",
        crack: "............................................................................................x.......x.......x.......x...x.x.dxdx",
        pound: "..........................o.......................o.......o.......o...o...o...o.o.o...o.o.o...o.o.o.o.o.o.o.o.o.dddddddddddddddd",
        clank: "..................................o...............................o...x...........o...x....o.x....o...x....o.x....o...x.o.x.x.xx",
        crash: "................................................................................................................................",
        drop: "x...............................................................................................................................",
        steam: "x.......................x.......................x.......................................x.......................................",
        didge: "................................................................1---------------1-------1-------1---1---1---1---1-1-1-1-1-1-1111",
        didge_deep: "1-------------------------------1-------------------------------................................................................",
        didge_toot: "........................5...........................6.......5...................................................................",
        buzz_pad: "1-------------------------------2-------------------------------1---------------2---------------4---------------5---------------",
        gulls: "....o.......................................o..................................................................................."}}]},
    // Pressure Vessel: a fridge.run original, EBM-style industrial (E phrygian, 128 BPM): metal kicks on every beat, a
    // square-wave ostinato on the flat 2nd, a distorted lead from bar 5; bar 12 vents. Linked to The Vent (8 bars): the
    // beat drops away under a square-beep arpeggio and the drone, then the kick hammers back into the top.
    {id: "pressure-vessel", artist: "fridge.run", genre: "Industrial", title: "Pressure Vessel", mood: "industrial, EBM, driving", movements: [
      {name: "Part 1", was: "pressure-vessel", bpm: 128, root: 40, scale: "phrygian", seed: 41, bars: 16, exact: true, echo: {dist_lead: 0.25, square_beep: 0.3}, parts: {
        metal_kick: "x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x...x.x.xxxxx...x...x...x...x...x...x...x...x...x...x...x...x...............x...x...x...x...x...x...x...x...x...x...x...x...x.x.x.x.x.x.xxxx",
        crack: "....x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x...x.x.dxdx....x.......x.......x.......x.......x.......x.......................x.......x.......x.......x.......x.......x...dxdxdxdxdxdxdxdx",
        clank: "..o...o...o...o...o...o...o.x.o...o...o...o...o...o...o...o.x.o...o...o...o...o...o...o...o.x.o...o...o...o...o...o...o...o.x.o...o...o...o...o...o...o...o.x.o...o...o...o...o...................o...o...o...o...o...o...o.x.o...o...o...o...o.xxxxxxxxxxxxxxxx",
        square_bass: "1.1.1.2.1.1.1.4.1.1.1.2.1.1.3.2.1.1.1.2.1.1.1.4.1.1.1.2.1.1.3.2.1.1.1.2.1.1.1.4.1.1.1.2.1.1.3.2.1.1.1.2.1.1.1.4.1.1.1.2.1.1.3.2.1.1.1.2.1.1.1.4.1.1.1.2.1.1.3.2.4.4.4.5.4.4.3.2.1---------------1.1.1.2.1.1.1.4.1.1.1.2.1.1.3.2.4.4.4.5.4.4.3.2.1.1.1.1.2.2.2.2.",
        dist_lead: "................................................................5---4---2---1---5---4---2---3-2-5---6---5---4---2-------1-------8---7---5---4---8---7---5---6-5-9---8---7---5---................5---4---2---1---5---4---2---3-2-5---6---5---4---2---2---1---1---",
        pound: "......................................................................................................................................o.......o...o...o.d.....o.......o...o...o.........o.........o...o.......o.d.....o...o.d.....o...o.o...o...o.o.o.o.d.d.dxdd",
        buzz_pad: "1-------------------------------1-------------------------------1-------------------------------1-------------------------------1-------------------------------4---------------................1-------------------------------4---------------5---------------",
        steam: "........................................................................................................................x.......................................................x...............................................................................",
        crash: "x...............................................................................................................................x...............................................................o...............................................................",
        drop: "................................................................................................................................................................................x..............................................................................."}},
      {name: "The Vent", was: "pressure-vessel-2", bpm: 128, root: 40, scale: "phrygian", seed: 42, bars: 8, exact: true, echo: {square_beep: 0.35}, space: {buzz_pad: 0.3}, parts: {
        deep_kick: "x...............................x...............................x.......x.......x.......x.......x...x...x...x...x...x...x.x.xxxx",
        square_beep: "1.3.5.8.5.3.1.3.2.4.5.9.5.4.2.4.1.3.5.8.5.3.1.3.4.5.8.9.8.5.4.2.1.3.5.8.5.3.1.3.2.4.5.9.5.4.2.4.1.3.5.8.5.3.1.3.4.5.8.9.8.9.8.9.",
        buzz_pad: "1-------------------------------2-------------------------------1-------------------------------4---------------5---------------",
        steam: "x.......................................x...............................................x.......................................",
        clank: "..................................................................o.......o.......o...o...o...o...o...o...o...o.x.x.x.x.xxxxxxxx",
        crack: "............................................................................................x.......x.......x.......x...x.x.dxdx",
        square_bass: "................................................................1---------------1---------------1.1.1.2.1.1.1.4.1.1.1.1.2.2.2.2."}}]},
    // Rust Choir: a fridge.run original, slow heavy industrial (D locrian, 84 BPM): booms and a deep kick, a half-time
    // crack, a choir on the locrian chords (the flat 5th), a distorted power riff from bar 5; bar 9 drops into the dark.
    {id: 'rust-choir', artist: 'fridge.run', genre: 'Industrial', title: 'Rust Choir', mood: 'industrial, heavy, choir',
      bpm: 84, root: 50, scale: 'locrian', seed: 43, bars: 16, exact: true, space: {choir: 0.4, dist_guitar: 0.12}, parts: {
      boom: 'x.......x.......x.......x.......x.......x.......x.......x...x...x.......x.......x.......x.......x.......x.......x...x...x.x.x.x.x...............................x.......x.......x.......x.......x.......x.......x.......x.......x.......x.......x.x.x.x.x.x.xxxx',
      deep_kick: 'x.....x...x.....x.....x...x.....x.....x...x.....x.....x...x.....x.....x...x.....x.....x...x.....x.....x...x.....x.....x...x.x.x.................................x.....x...x.....x.....x...x.....x.....x...x.....x.....x...x.....x.....x...x.....x.x.x.x.x.x.x.x.',
      crack: '........x...............x...............x...............x...............x...............x...............x...............x...x.x.........................................x...............x...............x...............x...............x...........x...x.x.dxdx',
      clank: '....o.......o.o.....o.......o.o.....o.......o.o.....o.......o.o.....o.......o.o.....o.......o.o.....o.......o.o.....o.......o.o.....................o...............o.......o.o.....o.......o.o.....o.......o.o.....o.......o.o.....o.......o.o.o.o.o.o.x.x.xxxx',
      choir: '1-------------------------------5---------------4---------------1-------------------------------2---------------1---------------1-------------------------------5---------------4---------------3---------------2---------------5---------------1---------------',
      dist_guitar: '................................................................1.1.1...2.1.....1.1.1...2.1...5.1.1.1...2.1.....4.4.4...5.4.2.1.................................1.1.1...2.1.....1.1.1...2.1...5.1.1.1...2.1.....1.1.1...2.1...5.4.4.4...5.4.2.1.1.1.1.1.1.1.1111',
      buzz_pad: '1-------------------------------1-------------------------------1-------------------------------1-------------------------------1-------------------------------1-------------------------------1-------------------------------1-------------------------------',
      drop: '................................................................................................................................x...............................................................................................................................',
      steam: '........................................................x...............................................................................................................................x.......................................................................',
      crash: 'x...............................................................................................................................................................x...............................................................................................',
      pound: '..........................................................................................................................................................o.......o.......o.......o...o...o...o...o...o...o...o...o...o...o...o...o...o...o...o.o.o.o.o.d.d.dxdd'}}
  ];
  var SCALES = {
    'minor-pent': [0, 3, 5, 7, 10], 'major-pent': [0, 2, 4, 7, 9], minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11],
    locrian: [0, 1, 3, 5, 6, 8, 10],  // a lowered 2nd and 5th: the darkest mode (metal riffs on the flat fifth)
    mixolydian: [0, 2, 4, 5, 7, 9, 10],   // a major scale with a lowered 7th
    chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]   // every semitone: degrees 1-9 are the root and the eight semitones above it
  };
  function customSongs() { try { var a = JSON.parse(localStorage.getItem(SONGS_KEY) || '[]'); return Array.isArray(a) ? a.filter(function (s) { return s && s.id && isSong(s); }) : []; } catch (e) { return []; } }
  // a song: notes of its own, or movements that have them
  function isSong(s) { return !!(s.parts || (Array.isArray(s.movements) && s.movements.some(function (m) { return m && m.parts; }))); }
  // a site's own songs (go.fridge.run's music-songs.js sets window.FridgeMusicSongs): listed after the built-in ones
  function extraSongs() {
    var x = window.FridgeMusicSongs; if (!Array.isArray(x)) return [];
    return x.filter(function (s) { return s && s.id && isSong(s) && !BUILT_IN.some(function (b) { return b.id === s.id; }); });
  }
  function allSongs() { return BUILT_IN.concat(extraSongs(), customSongs()); }
  // ---- genres: each song names one (song.genre); genres fall into a few families, the sections of the player's list
  // and of the music page. A genre not listed here lands in "Other"; songs made on the music page are "Yours".
  var GENRES = [
    {id: 'city', name: 'City', genres: ['City jazz', 'City ambient', 'City funk', 'Downtempo', 'Corporate tech']},
    {id: 'dnb', name: 'Drum and bass, neurofunk', genres: ['Drum and bass', 'Liquid drum and bass', 'Neurofunk']},
    {id: 'electronic', name: 'Electronic', genres: ['Big beat', 'Synth electronica', 'Progressive house', 'Bass house', 'Breakcore', 'Synth-pop']},
    {id: 'ambient', name: 'Ambient', genres: ['Ambient', 'Dark ambient', 'Cyber ambient', 'Whale song']},
    {id: 'hiphop', name: 'Hip-hop', genres: ['Hip-hop', 'Phonk', 'Emo trap']},
    {id: 'heavy', name: 'Industrial & rock', genres: ['Industrial', 'Gothic rock']},
    {id: 'world', name: 'Jungle & dub', genres: ['Jungle', 'Psychedelic dub', 'Game']}
  ], OTHER = {id: 'other', name: 'Other', genres: []}, YOURS = {id: 'yours', name: 'Yours', genres: []};
  function familyOf(s) {
    if (s && /^custom-/.test(String(s.id))) return YOURS;
    var g = String(s && s.genre || '').toLowerCase();
    for (var i = 0; i < GENRES.length; i++) if (GENRES[i].genres.some(function (x) { return x.toLowerCase() === g; })) return GENRES[i];
    return OTHER;
  }
  // ---- the shelf: a site's Christmas songs are on the list from 1 December to 1 January, New York time, and rest on a
  // shelf for the other eleven months (owner 2026-12-31): not in the player's list, never picked by it, and still
  // there for songById, old links and the music page, which keeps them in a box at the end of its list. Decided from
  // the clock alone, the same for every visitor: New York is five hours behind UTC all through those weeks.
  var SHELF = {genre: 'christmas', name: 'Christmas box', from: 1201, to: 101, back: '1 December'};
  function onShelf(now) {
    var d = new Date((now == null ? Date.now() : +now) - 18000000), day = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
    return day > SHELF.to && day < SHELF.from;
  }
  /** The shelf a song rests on now ({name, back}), or null while it is on the list. Your own songs never go on it. */
  function shelved(s, now) {
    return s && String(s.genre || '').toLowerCase() === SHELF.genre && familyOf(s) !== YOURS && onShelf(now) ? SHELF : null;
  }
  // "Control (Metro Station cover)" -> "Control": a bracket that only repeats the genre, the artist or "cover" goes
  function shortTitle(s) {
    var t = String(s && s.title || ''), m = /^(.*\S)\s*\(([^)]*)\)\s*$/.exec(t); if (!m) return t;
    var inner = m[2].toLowerCase(), g = String(s.genre || '').toLowerCase(), a = String(s.artist || '').toLowerCase();
    return (g && inner.indexOf(g) >= 0) || (a && a !== 'fridge.run' && inner.indexOf(a.replace(/\s*\(.*$/, '')) >= 0) || /\b(cover|sketch)\b/.test(inner) ? m[1] : t;
  }
  function songById(id) {
    var all = allSongs(), hit = all.find(function (s) { return s.id === id; });
    if (hit) return hit;
    for (var i = 0; i < all.length; i++) {            // a movement: "<song>~<n>", or the id it had as a song of its own
      var mv = movementsOf(all[i]);
      for (var j = 0; j < mv.length; j++) if (mv[j].id === id || mv[j].was === id) return mv[j];
    }
    return BUILT_IN[0];
  }

  // ---- instruments: tiny synthesized voices -----------------------------------------------------------------------
  var ctx = null, master = null, noiseBuf = null, echo = null, send = 0, space = null, spaceSend = 0, glitchAmt = 0, stepDur = 0.12,
    lfoNow = null, noteAt = 0, noteLen = 0, pumpAmt = 0, pumpBus = null;
  function audio() {
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      // one shared echo: a dotted-eighth delay (it follows the tempo), each repeat darker and thinner; parts send to it
      // by song.echo[part] (0-0.6). One delay line for the whole song, so it costs next to nothing.
      echo = {inp: ctx.createGain(), hp: ctx.createBiquadFilter(), d: ctx.createDelay(1.5), lp: ctx.createBiquadFilter(), fb: ctx.createGain()};
      echo.hp.type = 'highpass'; echo.hp.frequency.value = 180; echo.lp.type = 'lowpass'; echo.lp.frequency.value = 2600; echo.fb.gain.value = 0.38;
      echo.inp.connect(echo.hp); echo.hp.connect(echo.d); echo.d.connect(echo.lp); echo.lp.connect(echo.fb); echo.fb.connect(echo.d); echo.lp.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return ctx;
  }
  // where a voice plays into: the master, plus the echo when the part being played sends to it
  // (and the space - a reverb - when it sends to that)
  function out() {
    if (!send && !spaceSend && !pumpAmt && !lfoNow) return master;
    var dry = ctx.createGain();
    if (pumpAmt) {                                                            // the part of it that ducks under the kick
      var still = ctx.createGain(), ducked = ctx.createGain(); still.gain.value = 1 - pumpAmt; ducked.gain.value = pumpAmt;
      dry.connect(still); still.connect(master); dry.connect(ducked); ducked.connect(pumpNode());
    } else dry.connect(master);
    if (send) { var wet = ctx.createGain(); wet.gain.value = send; dry.connect(wet); wet.connect(echo.inp); }
    if (spaceSend) { var sp = ctx.createGain(); sp.gain.value = spaceSend; dry.connect(sp); sp.connect(spaceBus().inp); }
    return lfoNow ? lfoChain(lfoNow, noteAt, noteLen, dry, false) : dry;
  }
  // Pump: parts that make room for the kick (song.pump[part], 0-1), as a sidechain compressor would. One gain for the
  // whole song dips at every kick and comes back over about a step and a half.
  function pumpNode() { if (!pumpBus) { pumpBus = ctx.createGain(); pumpBus.connect(master); } return pumpBus; }
  var pumpWas = null;   // the last dip: down at .t, back up from .a to .b
  function pumpHit(t, dur) {
    var g = pumpNode().gain, at = Math.max(ctx.currentTime, t - 0.004), v = 1;
    if (pumpWas && at < pumpWas.b) { if (at <= pumpWas.t) return; v = at <= pumpWas.a ? 0 : (at - pumpWas.a) / (pumpWas.b - pumpWas.a); }   // still coming back
    g.cancelScheduledValues(at); if (v < 1 && at > pumpWas.a) g.linearRampToValueAtTime(v, at); else g.setValueAtTime(v, at);
    pumpWas = {t: t, a: t + dur * 0.5, b: t + dur * 2.2};
    g.linearRampToValueAtTime(0, t + 0.003); g.setValueAtTime(0, pumpWas.a); g.linearRampToValueAtTime(1, pumpWas.b);
  }
  // The LFO (2026-12-31): a wobble for any melodic part. song.lfo[part] = {rate, shape, depth, open, bite}: a slow
  // oscillator, locked to the tempo, that opens and shuts two low-passes in a row (24 dB an octave) over the part.
  //   rate   a pattern on the step grid, like the notes: 1 2 3 4 6 8 = that many wobbles a beat, h = one in two beats,
  //          0 = stay open, . = carry on; a single character is one speed all through. It may change while a note is held, and every change starts a new wobble.
  //   shape  sine, fall (snaps open, closes), rise (opens, snaps shut), square (open and shut)
  //   depth  0-1, how far it shuts (1 = five octaves); open = the cutoff when open, Hz; bite = 0-1, resonance
  // Every note starts its own wobble, so the rhythm is the same each time.
  var LFO_RATES = {h: 0.5, 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 6: 6, 8: 8};
  var LFO_SHAPES = {
    sine: function (p) { return (1 - Math.cos(2 * Math.PI * p)) / 2; },
    fall: function (p) { return p < 0.06 ? p / 0.06 : Math.pow(1 - (p - 0.06) / 0.94, 1.3); },
    rise: function (p) { return p > 0.94 ? (1 - p) / 0.06 : Math.pow(p / 0.94, 1.3); },
    square: function (p) { return p < 0.05 ? p / 0.05 : p < 0.5 ? 1 : p < 0.55 ? (0.55 - p) / 0.05 : 0; }
  };
  var LFO_PLAIN = {rate: '2', shape: 'sine', depth: 0.8, open: 2600, bite: 0.4};
  /** A part's LFO with every setting filled in, or null when it has none (a voice may bring its own: instrument.lfo). */
  function lfoOf(s, name) {
    var ins = INSTRUMENTS[name], own = s.lfo && s.lfo[name], base = (ins && ins.lfo) || LFO_PLAIN; if (!ins || !ins.melodic || !(own || ins.lfo)) return null;
    own = own || {}; var n = function (k, lo, hi) { var v = own[k] == null || !isFinite(+own[k]) ? base[k] : +own[k]; return Math.max(lo, Math.min(hi, v)); };
    return {rate: /^[.h0-468]+$/.test(own.rate || '') ? own.rate : base.rate, shape: Object.prototype.hasOwnProperty.call(LFO_SHAPES, own.shape) ? own.shape : base.shape, depth: n('depth', 0, 1), open: n('open', 300, 8000), bite: n('bite', 0, 1)};
  }
  /** The LFO for one note: at step `at`, `steps` long. `segs` are its wobbles: [step in the note, wobbles a beat]. */
  function lfoFor(s, name, at, steps) {
    var L = lfoOf(s, name); if (!L || !L.depth) return null;
    var r = L.rate, segs = [], c, i;
    if (r.length === 1) segs.push([0, r === '.' ? 2 : LFO_RATES[r]]);           // one speed all through
    else for (i = 0; i < steps; i++) { c = r.charAt((at + i) % r.length); if (c !== '.') segs.push([i, LFO_RATES[c]]); }
    if (!segs.length || segs[0][0]) { for (i = 1, c = '.'; i <= r.length && c === '.'; i++) c = r.charAt((((at - i) % r.length) + r.length) % r.length); segs.unshift([0, c === '.' ? 2 : LFO_RATES[c]]); }
    return {shape: L.shape, depth: L.depth, open: L.open, bite: L.bite, segs: segs, id: [L.shape, L.depth, L.open, L.bite, segs.join(' ')].join('/')};
  }
  function lfoChain(L, t, len, to, driven) {
    var gap = 0.002, n = Math.max(2, Math.ceil(len / gap) + 1), curve = new Float32Array(n), shape = LFO_SHAPES[L.shape], k = 0;
    for (var i = 0; i < n; i++) {
      var at = i / (n - 1) * len / stepDur; while (k + 1 < L.segs.length && at >= L.segs[k + 1][0] - 1e-6) k++;
      var rate = L.segs[k][1], p = (at - L.segs[k][0]) * rate / 4;             // four steps to a beat
      curve[i] = rate ? -6000 * L.depth * (1 - shape(p - Math.floor(p))) : 0;
    }
    var a = filt('lowpass', L.open, 0.5 + L.bite * 9), b = filt('lowpass', L.open, 0.5);   // a low-pass's Q is in dB
    [a, b].forEach(function (f) { f.detune.setValueCurveAtTime(curve, t, len); }); a.connect(b);
    if (driven) { var w = shaper(3); b.connect(w); w.connect(to); } else b.connect(to);
    return a;
  }
  // Space: one dark reverb (a convolver with a made-up 2.4 s room: noise that decays and darkens), built only when a
  // song sends to it (song.space[part], 0-0.6) - the wet, washed sound. One for the whole page.
  function spaceBus() {
    if (space) return space;
    var sr = ctx.sampleRate, n = Math.floor(sr * 2.4), ir = ctx.createBuffer(2, n, sr), pre = Math.floor(sr * 0.018);
    for (var c = 0; c < 2; c++) {
      var d = ir.getChannelData(c), lp = 0;
      for (var i = pre; i < n; i++) {
        var k = (i - pre) / sr, a = 0.55 - 0.42 * Math.min(1, k / 1.6);   // later reflections darker
        lp += a * ((Math.random() * 2 - 1) - lp); d[i] = lp * Math.exp(-k * 2.9);
      }
    }
    space = {inp: ctx.createGain(), hp: ctx.createBiquadFilter(), conv: ctx.createConvolver(), g: ctx.createGain()};
    space.hp.type = 'highpass'; space.hp.frequency.value = 140; space.conv.buffer = ir; space.g.gain.value = 0.9;
    space.inp.connect(space.hp); space.hp.connect(space.conv); space.conv.connect(space.g); space.g.connect(master);
    return space;
  }
  // a raw square wave: the plain electronic buzz (an alarm, an IV pump), a fast attack, held for the note, no distortion
  function square(t, freq, peak, len) {
    var o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), end = t + Math.max(0.05, len);
    o.type = 'square'; o.frequency.value = freq; lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.setValueAtTime(peak, Math.max(t + 0.005, end - 0.015)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.025);
    o.connect(lp); lp.connect(g); g.connect(out()); o.start(t); o.stop(end + 0.05);
  }
  function env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function drum(t, f0, f1, decay, peak, type, slap, to) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + decay * 0.6);
    env(g, t, peak, 0.003, decay); o.connect(g); g.connect(to || out()); o.start(t); o.stop(t + decay + 0.05);
    if (slap) noise(t, slap[0], slap[1], slap[2], 'bandpass');
  }
  function noise(t, freq, peak, decay, type, to) {   // to: where it plays, when a voice says so (default: out())
    var n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noiseBuf;
    f.type = type || 'highpass'; f.frequency.value = freq; env(g, t, peak, 0.002, decay);
    n.connect(f); f.connect(g); g.connect(to || out()); n.start(t, Math.random() * 0.5); n.stop(t + decay + 0.05);
  }
  function tone(t, freq, peak, decay, type, partial) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = freq;
    env(g, t, peak, 0.004, decay); o.connect(g); g.connect(out()); o.start(t); o.stop(t + decay + 0.05);
    if (partial) { var p = ctx.createOscillator(), pg = ctx.createGain(); p.frequency.value = freq * partial; env(pg, t, peak * 0.3, 0.002, decay * 0.25); p.connect(pg); pg.connect(out()); p.start(t); p.stop(t + decay); }
  }
  function pad(t, freq, peak, len) {
    var f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(1.2, len * 0.4)); g.gain.linearRampToValueAtTime(0.0001, t + len);
    [1, 1.005, 1.5].forEach(function (r) { var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * r; o.connect(f); o.start(t); o.stop(t + len + 0.1); });
    f.connect(g); g.connect(out());
  }
  // A synth voice: detuned oscillators through a low-pass that closes from cut0 to cut1 (horn, brass, synth bass).
  function synth(t, freq, peak, len, type, cut0, cut1, detunes) {
    var f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(cut0, t); f.frequency.exponentialRampToValueAtTime(cut1, t + len * 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.setValueAtTime(peak, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    (detunes || [1]).forEach(function (r) { var o = ctx.createOscillator(); o.type = type; o.frequency.value = freq * r; o.connect(f); o.start(t); o.stop(t + len + 0.05); });
    f.connect(g); g.connect(out());
  }
  // A soft-clipping waveshaper (distortion), one curve per amount. Odd length and symmetric, so silence stays 0 (no DC offset).
  var curves = {};
  function shaper(k) {
    if (!curves[k]) { var n = 1025, c = new Float32Array(n); for (var i = 0; i < n; i++) { var x = i * 2 / (n - 1) - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } curves[k] = c; }
    var w = ctx.createWaveShaper(); w.curve = curves[k]; w.oversample = '2x'; return w;
  }
  // Metal: noise ringing through a few narrow, inharmonic band-passes, slightly driven - struck sheet metal, pipes.
  function metal(t, peak, freqs, decay) {
    var g = ctx.createGain(), w = shaper(4); env(g, t, peak, 0.001, decay); w.connect(g); g.connect(out());
    freqs.forEach(function (f, i) { var n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), bg = ctx.createGain(); n.buffer = noiseBuf;
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 28; bg.gain.value = 6 / (i + 1);
      n.connect(bp); bp.connect(bg); bg.connect(w); n.start(t, Math.random() * 0.5); n.stop(t + decay + 0.05); });
  }
  // Boom: a hard industrial hit - a fast pitch-dropping sine driven into distortion, a click on top, short tail.
  function boom(t, peak) {
    var o = ctx.createOscillator(), g = ctx.createGain(), w = shaper(9), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.16);
    env(g, t, peak, 0.002, 0.34); o.connect(w); w.connect(lp); lp.connect(g); g.connect(out()); o.start(t); o.stop(t + 0.42);
    noise(t, 2500, peak * 0.5, 0.015);
  }
  // Deep kick: a click, then a sine that falls into the sub - tuned to the song's root (folded to 36-52 Hz) - and rings
  // for most of a second, lightly driven so its harmonics carry on small speakers. The very deep hit of bass house.
  function deepKick(t, peak) {
    var r = song && song.root ? 440 * Math.pow(2, (song.root - 69) / 12) : 41.2; while (r > 52) r /= 2; while (r < 36) r *= 2;
    var o = ctx.createOscillator(), g = ctx.createGain(), w = shaper(2), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(r * 1.25, t + 0.05); o.frequency.exponentialRampToValueAtTime(r, t + 0.28);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.003); g.gain.setTargetAtTime(peak * 0.55, t + 0.05, 0.1); g.gain.setTargetAtTime(0.0001, t + 0.2, 0.13);
    o.connect(w); w.connect(lp); lp.connect(g); g.connect(out()); o.start(t); o.stop(t + 1.25);
    noise(t, 3000, peak * 0.22, 0.012);
  }
  // Pumping sub: a held sine sub (a touch driven, for its harmonics) that ducks on every beat and swells back on the
  // off-beat - the sidechain pump of house music, made with the note's own envelope (no compressor). Held.
  function subPump(t, freq, peak, len) {
    var o = ctx.createOscillator(), g = ctx.createGain(), w = shaper(1.5), beat = stepDur * 4, end = t + Math.max(0.1, len);
    o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t);
    for (var b = t; b < end - 0.02; b += beat) {
      g.gain.setValueAtTime(0.0001, b); g.gain.linearRampToValueAtTime(peak * 0.35, b + beat * 0.3);
      g.gain.linearRampToValueAtTime(peak, b + beat * 0.62); g.gain.setValueAtTime(peak, Math.min(end, b + beat) - 0.012);
      g.gain.linearRampToValueAtTime(0.0001, Math.min(end, b + beat));
    }
    o.connect(w); w.connect(g); g.connect(out()); o.start(t); o.stop(end + 0.05);
  }
  // Distorted guitar: a power chord (root, fifth, octave) of detuned saws driven hard into a waveshaper, then a
  // speaker-cabinet curve (no fizz above ~3.4 kHz, no mud below ~90 Hz). Held: a note of one step is palm-muted
  // (darker, a quick choke - the chug); longer notes ring for their length.
  function distGuitar(t, freq, peak, len) {
    var mute = len < stepDur * 1.5, w = shaper(70), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 90; lp.type = 'lowpass'; lp.Q.value = 0.8; mid.type = 'peaking'; mid.frequency.value = 900; mid.Q.value = 1; mid.gain.value = -5;
    lp.frequency.setValueAtTime(mute ? 1500 : 3400, t); if (mute) lp.frequency.exponentialRampToValueAtTime(700, t + 0.12);
    var end = t + Math.max(0.08, len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    if (mute) g.gain.setTargetAtTime(0.0001, t + 0.03, 0.05);
    else { g.gain.setTargetAtTime(peak * 0.7, t + 0.05, 0.3); g.gain.setValueAtTime(peak * 0.6, Math.max(t + 0.06, end - 0.02)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.05); }
    var stop = mute ? t + 0.3 : end + 0.08;
    [[1, 1], [1.007, 0.8], [1.5, 0.75], [2, 0.5]].forEach(function (r) { var o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = freq * r[0]; og.gain.value = r[1]; o.connect(og); og.connect(w); o.start(t); o.stop(stop); });
    w.connect(hp); hp.connect(mid); mid.connect(lp); lp.connect(g); g.connect(out());
  }
  // Clean guitar: a real plucked string (Karplus-Strong), voiced warm - a soft, dark pick (heavily low-passed noise,
  // plucked a fifth of the way along) circulating in a delay line one period long through a 3-tap smoothing filter, so
  // the highs die within a few passes and the low strings ring for seconds (a nylon / neck-pickup tone, not a
  // harpsichord). Computed once per pitch (a 2.4 s mono buffer, 16 cached). Played as two copies a few cents apart, the
  // second 9 ms late - the chorused, washed tone of a lo-fi guitar loop - plus a quiet sine on the fundamental for body,
  // through a gentle top cut and a low-mid bump. Not held: notes ring over each other like a picked arpeggio.
  var plucks = [];
  // String kinds (pluckBuf's second argument): how bright the pick is (0-1, a low-pass on the noise burst), where along
  // the string it is plucked, how fast the highs die (the loop filter's side taps: 0.25 dark ... 0.06 bright), how long
  // the low strings ring (t60 = ring / freq, clamped) and the buffer's length. The guitar is the original voicing.
  var STRINGS = {
    guitar: {pick: 0.11, at: 0.2, taps: 0.25, ring: 300, lo: 1.2, hi: 3.6, len: 2.4},
    harpsichord: {pick: 0.75, at: 0.07, taps: 0.09, ring: 240, lo: 0.9, hi: 2.4, len: 2.4},
    guzheng: {pick: 0.5, at: 0.12, taps: 0.14, ring: 560, lo: 1.6, hi: 3.4, len: 3.4},
    koto: {pick: 0.38, at: 0.23, taps: 0.17, ring: 330, lo: 1.0, hi: 2.6, len: 2.6}
  };
  function pluckBuf(freq, kind) {
    var S = STRINGS[kind] || STRINGS.guitar, sr = ctx.sampleRate, key = (kind || 'guitar') + Math.round(freq * 8) + '@' + sr;
    for (var i = 0; i < plucks.length; i++) if (plucks[i].k === key) { var hit = plucks.splice(i, 1)[0]; plucks.push(hit); return hit.b; }
    var n = Math.floor(sr * S.len), buf = ctx.createBuffer(1, n, sr), d = new Float32Array(n), L = Math.max(3, Math.round(sr / freq));
    var t60 = Math.max(S.lo, Math.min(S.hi, S.ring / freq)), rho = Math.pow(0.001, L / (sr * t60)), lp = 0, pick = Math.max(1, Math.floor(L * S.at));
    var seed = Math.round(freq * 1000) % 2147483647 || 1, rnd = function () { seed = seed * 16807 % 2147483647; return seed / 2147483647 * 2 - 1; };
    var ex = new Float32Array(L); for (i = 0; i < L; i++) { lp += S.pick * (rnd() - lp); ex[i] = lp; }  // the pick: soft and dark ... a sharp quill
    for (i = L - 1; i >= pick; i--) ex[i] -= ex[i - pick];                                                  // where it's picked (a comb)
    var ta = S.taps, tb = 1 - 2 * ta;
    for (i = 0; i < n; i++) d[i] = i < L + 1 ? (i < L ? ex[i] : 0) : rho * (ta * d[i - L - 1] + tb * d[i - L] + ta * d[i - L + 1]);
    var m = 0; for (i = 0; i < L * 4 && i < n; i++) m = Math.max(m, Math.abs(d[i])); if (m) for (i = 0; i < n; i++) d[i] /= m;
    buf.copyToChannel(d, 0);   // copyToChannel, not writes into getChannelData: some Web Audio implementations copy that array
    plucks.push({k: key, b: buf}); if (plucks.length > 16) plucks.shift();
    return buf;
  }
  function cleanGuitar(t, freq, peak) {
    var lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), g = ctx.createGain(), buf = pluckBuf(freq), end = t + 2.3;
    lp.type = 'lowpass'; lp.frequency.value = 1900; lp.Q.value = 0.5; hp.type = 'highpass'; hp.frequency.value = 55;
    body.type = 'peaking'; body.frequency.value = 180; body.Q.value = 0.9; body.gain.value = 4;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.setValueAtTime(peak, end - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, end);
    [[0.9977, 0, 0.55], [1.0023, 0.009, 0.45]].forEach(function (c) { var s = ctx.createBufferSource(), sg = ctx.createGain(); s.buffer = buf; s.playbackRate.value = c[0]; sg.gain.value = c[2];
      s.connect(sg); sg.connect(hp); s.start(t + c[1]); s.stop(end); });
    var o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = freq; og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.22, t + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(2.2, 160 / freq));
    o.connect(og); og.connect(hp); o.start(t); o.stop(end);
    hp.connect(body); body.connect(lp); lp.connect(g); g.connect(out());
  }
  // 808: the trap / phonk bass - a sine that punches in from above its pitch, a click, a long sustain for the note's
  // length and a soft release; driven for harmonics small speakers can play. drive: 2.5 clean, 14 the dirty phonk 808.
  function bass808(t, freq, peak, len, drive) {
    var end = t + Math.max(0.3, len), o = ctx.createOscillator(), g = ctx.createGain(), w = shaper(drive), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = drive > 6 ? 2400 : 1000;
    o.frequency.setValueAtTime(freq * 2.4, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.055);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.setTargetAtTime(peak * 0.72, t + 0.03, 0.2);
    g.gain.setTargetAtTime(0.0001, end, 0.07);
    o.connect(w); w.connect(lp); lp.connect(g); g.connect(out()); o.start(t); o.stop(end + 0.5);
    noise(t, 2600, peak * 0.18, 0.01);
  }
  // Cowbell: the 808's two detuned squares (a ratio of 1.48) through a band-pass, slightly driven - a sharp clack and a
  // short metallic ring. Pitched, so it can carry a phonk melody.
  function cowbell(t, freq, peak) {
    var bp = ctx.createBiquadFilter(), g = ctx.createGain(), w = shaper(3); bp.type = 'bandpass'; bp.frequency.value = freq * 1.25; bp.Q.value = 1.3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.002); g.gain.setTargetAtTime(peak * 0.32, t + 0.008, 0.025); g.gain.setTargetAtTime(0.0001, t + 0.05, 0.1);
    [1, 1.48].forEach(function (r) { var o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = freq * r; o.connect(bp); o.start(t); o.stop(t + 0.7); });
    bp.connect(w); w.connect(g); g.connect(out());
  }
  // Clap: three quick band-passed noise bursts, then a short tail - the trap clap.
  function clap(t, peak) { for (var i = 0; i < 3; i++) noise(t + i * 0.011, 1150, peak * 0.75, 0.012, 'bandpass'); noise(t + 0.033, 1250, peak, 0.17, 'bandpass'); }
  // Plucked strings from pluckBuf (see STRINGS): play a computed string through a gain envelope into a chain of
  // filters. copies: [[rate, delay s, gain], ...] (two copies a few cents apart chorus it). Returns the sources, so a
  // voice can bend or vibrate their pitch (playbackRate).
  function strike(t, buf, peak, end, copies, chain) {
    var g = ctx.createGain(), srcs = [], first = chain[0], last = chain[chain.length - 1];
    for (var i = 0; i < chain.length - 1; i++) chain[i].connect(chain[i + 1]);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.003); g.gain.setValueAtTime(peak, end - 0.25); g.gain.exponentialRampToValueAtTime(0.0001, end);
    copies.forEach(function (c) { var s = ctx.createBufferSource(), sg = ctx.createGain(); s.buffer = buf; s.playbackRate.value = c[0]; sg.gain.value = c[2];
      s.connect(sg); sg.connect(first); s.start(t + c[1]); s.stop(end); srcs.push(s); });
    last.connect(g); g.connect(out()); return srcs;
  }
  function filt(type, f, q, gain) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; if (gain != null) b.gain.value = gain; return b; }
  // Harpsichord: a quill snaps the string near its end - a bright, nasal pluck whose highs ring on, two 8' strings a
  // few cents apart and a quieter 4' (the octave) above them, a dry click of the jack, a thin wooden body. Not held:
  // notes ring over each other (the buffer is the instrument's natural decay).
  function harpsichord(t, freq, peak) {
    var end = t + Math.min(2.3, 0.6 + 260 / freq);
    strike(t, pluckBuf(freq, 'harpsichord'), peak, end, [[0.9988, 0, 0.5], [1.0012, 0.004, 0.42]], [filt('highpass', 110), filt('peaking', 2600, 1.1, 4), filt('lowpass', 9000, 0.5)]);
    strike(t + 0.006, pluckBuf(freq * 2, 'harpsichord'), peak * 0.26, end - 0.3, [[1, 0, 1]], [filt('highpass', 300), filt('lowpass', 8000, 0.5)]);
    noise(t, 3500, peak * 0.07, 0.007);
  }
  // Guzheng: the Chinese zither - a bright nylon-steel pluck that rings for seconds; a held note (two steps or more)
  // gets the left hand's vibrato (yao zhi), growing after the attack. Its slide twin starts a whole tone low and is
  // pressed up into the note.
  function guzheng(t, freq, peak, len, slide) {
    var end = t + Math.min(3.3, Math.max(1.2, len + 1.6));
    var srcs = strike(t, pluckBuf(freq, 'guzheng'), peak, end, [[0.9993, 0, 0.6], [1.0007, 0.007, 0.4]], [filt('highpass', 90), filt('peaking', 1900, 1, 3), filt('lowpass', 7500, 0.6)]);
    srcs.forEach(function (s) {
      if (slide) { var r = s.playbackRate.value; s.playbackRate.setValueAtTime(r * 0.8909, t); s.playbackRate.setValueAtTime(r * 0.8909, t + 0.05); s.playbackRate.exponentialRampToValueAtTime(r, t + 0.19); }
      if (len >= stepDur * 1.8 || slide) {
        var lfo = ctx.createOscillator(), dg = ctx.createGain(); lfo.frequency.value = 5.2; dg.gain.setValueAtTime(0, t);
        dg.gain.setValueAtTime(0, t + 0.22); dg.gain.linearRampToValueAtTime(s.playbackRate.value * 0.007, t + 0.7);
        lfo.connect(dg); dg.connect(s.playbackRate); lfo.start(t); lfo.stop(end);
      }
    });
    noise(t, 4200, peak * 0.05, 0.005);
  }
  // Koto: the Japanese zither - a woodier, shorter pluck with the twang of a silk string settling (it starts a little
  // sharp and falls into tune in 50 ms), a quick knock of the pick (tsume) and a hollow body.
  function koto(t, freq, peak) {
    var end = t + Math.min(2.5, 0.7 + 300 / freq);
    var srcs = strike(t, pluckBuf(freq, 'koto'), peak, end, [[1, 0, 0.62], [1.0016, 0.005, 0.38]], [filt('highpass', 100), filt('peaking', 420, 1.2, 4), filt('peaking', 3000, 1.4, 2), filt('lowpass', 6500, 0.6)]);
    srcs.forEach(function (s) { var r = s.playbackRate.value; s.playbackRate.setValueAtTime(r * 1.012, t); s.playbackRate.exponentialRampToValueAtTime(r, t + 0.05); });
    noise(t, 2500, peak * 0.09, 0.006, 'bandpass');
  }
  // Taiko: a huge barrel drum - a deep skin that falls in pitch and rings, a second, higher mode, the slap of the
  // stick (bachi) and the air of the hall. Rim (kara): the stick on the wooden body - a dry, bright knock.
  function taiko(t, peak) {
    [[92, 52, 0.95, 1], [158, 96, 0.4, 0.42]].forEach(function (m) {
      var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(m[0], t); o.frequency.exponentialRampToValueAtTime(m[1], t + m[2] * 0.5);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * m[3], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + m[2]);
      o.connect(g); g.connect(out()); o.start(t); o.stop(t + m[2] + 0.05);
    });
    noise(t, 900, peak * 0.55, 0.07, 'lowpass'); noise(t, 2200, peak * 0.18, 0.02, 'bandpass');
  }
  function taikoRim(t, peak) { tone(t, 1750, peak * 0.5, 0.035, 'triangle'); tone(t, 2730, peak * 0.25, 0.02, 'sine'); noise(t, 3200, peak * 0.3, 0.015, 'bandpass'); }
  // Boop: a soft round "pon" - a sine that drops into its pitch in 25 ms with a quiet fifth above it; the bubbly,
  // game-like note of Japanese ambient pop. Melodic.
  function boop(t, freq, peak) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(freq * 1.5, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.025);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(g); g.connect(out()); o.start(t); o.stop(t + 0.4);
    tone(t, freq * 3, peak * 0.08, 0.09, 'sine');
  }
  // FM bell: two-operator FM (the late-80s/90s digital bell) - a carrier with a modulator at 3.5x whose depth falls
  // fast, so the clangy, glassy strike melts into a pure tone; a second pair at 1:1 gives it body. Melodic.
  function fmBell(t, freq, peak) {
    [[3.5, 5.5, 1.6, 1], [1, 1.6, 0.9, 0.45]].forEach(function (p) {
      var c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(), dec = Math.min(2.4, p[2] * (0.6 + 300 / freq));
      c.frequency.value = freq; m.frequency.value = freq * p[0];
      mg.gain.setValueAtTime(freq * p[1], t); mg.gain.exponentialRampToValueAtTime(freq * 0.08, t + dec * 0.5);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * p[3], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(out()); m.start(t); c.start(t); m.stop(t + dec + 0.05); c.stop(t + dec + 0.05);
    });
  }
  // Cyber pad: three detuned saws and a square an octave down through a resonant low-pass that slowly sweeps open and
  // closed (a 7 s LFO) - the humming, wavering pad of a 90s computer world. Held.
  function cyberPad(t, freq, peak, len) {
    var end = t + Math.max(0.3, len), lp = filt('lowpass', 900, 5), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.14; lg.gain.value = 650; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t); lfo.stop(end + 1.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(1.4, len * 0.4)); g.gain.setValueAtTime(peak, Math.max(t + Math.min(1.4, len * 0.4), end - 0.05)); g.gain.linearRampToValueAtTime(0.0001, end + 1.2);
    [[1, 'sawtooth', 1], [1.006, 'sawtooth', 0.8], [0.994, 'sawtooth', 0.8], [0.5, 'square', 0.35]].forEach(function (o) {
      var x = ctx.createOscillator(), xg = ctx.createGain(); x.type = o[1]; x.frequency.value = freq * o[0]; xg.gain.value = o[2]; x.connect(xg); xg.connect(lp); x.start(t); x.stop(end + 1.3); });
    lp.connect(g); g.connect(out());
  }
  // Fridge hum: the compressor in the kitchen at night - the motor's low hum (the note folded into 45-70 Hz, with its
  // strong second and a buzzy third), the fan's airy whoosh, a faint whine that wanders. Fades in and out slowly and
  // runs a second past its note, so a hum held to the end of the pattern and started again joins up. Held.
  function fridgeHum(t, freq, peak, len) {
    var f = freq; while (f > 70) f /= 2; while (f < 45) f *= 2;
    var end = t + Math.max(0.5, len), g = ctx.createGain(), lp = filt('lowpass', 700, 0.7), stop = end + 1.3;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 1.1); g.gain.setValueAtTime(peak, Math.max(t + 1.1, end - 0.05)); g.gain.linearRampToValueAtTime(0.0001, end + 1.1);
    [[1, 'sine', 0.55], [2, 'sine', 1], [3, 'triangle', 0.3], [4.003, 'sine', 0.14], [6, 'sine', 0.06]].forEach(function (h) {
      var o = ctx.createOscillator(), og = ctx.createGain(); o.type = h[1]; o.frequency.value = f * h[0]; og.gain.value = h[2]; o.connect(og); og.connect(lp); o.start(t); o.stop(stop); });
    var n = ctx.createBufferSource(), nf = filt('bandpass', 380, 0.6), ng = ctx.createGain(); n.buffer = noiseBuf; n.loop = true; ng.gain.value = 0.5;
    n.connect(nf); nf.connect(ng); ng.connect(g); n.start(t, Math.random() * 0.5); n.stop(stop);
    var w = ctx.createOscillator(), wg = ctx.createGain(), wl = ctx.createOscillator(), wlg = ctx.createGain(); w.frequency.value = f * 37; wg.gain.value = 0.012;
    wl.frequency.value = 0.09; wlg.gain.value = f * 0.6; wl.connect(wlg); wlg.connect(w.frequency); w.connect(wg); wg.connect(g); w.start(t); wl.start(t); w.stop(stop); wl.stop(stop);
    lp.connect(g); g.connect(out());
  }
  // Pulse arp: the analog sequence of a tense hacker-thriller score - a saw and a narrow pulse a few cents apart,
  // plucked through a resonant low-pass that snaps open and shuts within ~150 ms, so a line of 16ths ticks like a
  // machine thinking. Each note's filter opens a little differently (by pitch), so a held pattern breathes. Melodic.
  function pulseArp(t, freq, peak) {
    var lp = filt('lowpass', 300, 6), g = ctx.createGain(), top = 1800 + (freq % 7) * 260;
    lp.frequency.setValueAtTime(top, t); lp.frequency.exponentialRampToValueAtTime(260, t + 0.15);
    env(g, t, peak, 0.003, 0.26);
    [['sawtooth', 1, 1], ['square', 1.005, 0.45], ['sine', 0.5, 0.5]].forEach(function (o) {
      var x = ctx.createOscillator(), xg = ctx.createGain(); x.type = o[0]; x.frequency.value = freq * o[1]; xg.gain.value = o[2]; x.connect(xg); xg.connect(lp); x.start(t); x.stop(t + 0.32); });
    lp.connect(g); g.connect(out());
  }
  // ---- city voices (2026-12-14): keys, strings, vibes, plucks, supersaws, stabs, an upright and a Reese bass, and a
  // jazz / breaks kit - for the city-sim set (jazz, downtempo, 90s electronica, 2000s corporate tech, drum and bass).
  // A held voice's level falls as it rings (ringLevel) and lets go in a fraction of a second when the note ends.
  function ringLevel(peak, t, end, dec) { return Math.max(0.0002, peak * Math.pow(0.03, Math.min(1, (end - t) / dec))); }
  // Electric piano: a tine piano made with FM - a sine carrier with a 1:1 modulator that starts deep and fades (the bark
  // of a hard key), a quiet 14:1 tine ping on the attack, and a slow tremolo as it rings. Held.
  function ePiano(t, freq, peak, len) {
    var end = t + Math.max(0.1, len), dec = Math.min(3.5, 1.2 + 300 / freq), rel = end + 0.22;
    var c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    c.frequency.value = freq; m.frequency.value = freq;
    mg.gain.setValueAtTime(freq * 1.9, t); mg.gain.exponentialRampToValueAtTime(freq * 0.22, t + 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(ringLevel(peak, t, end, dec), end); g.gain.exponentialRampToValueAtTime(0.0001, rel);
    var tr = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); tr.gain.value = 0.85; lfo.frequency.value = 4.8; lg.gain.value = 0.15;
    lfo.connect(lg); lg.connect(tr.gain); m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(tr); tr.connect(out());
    [c, m, lfo].forEach(function (o) { o.start(t); o.stop(rel + 0.05); });
    tone(t, freq * 14, peak * 0.05 * Math.min(1, 400 / freq), 0.05, 'sine');
  }
  // Piano: a struck string - a wave with the hammer's bright harmonics on three strings a hair apart, a low-pass that
  // closes as the note rings (the highs die first) and a soft felt thump. Held: letting go damps it.
  var pianoWave = null;
  function piano(t, freq, peak, len) {
    if (!pianoWave) { var re = new Float32Array(16), im = new Float32Array(16); for (var h = 1; h < 16; h++) im[h] = Math.pow(h, -1.35) * (h % 7 === 0 ? 0.3 : 1); pianoWave = ctx.createPeriodicWave(re, im); }
    var end = t + Math.max(0.1, len), dec = Math.min(4.5, 1.5 + 500 / freq), rel = end + 0.15, top = Math.min(9000, freq * 9);
    var lp = filt('lowpass', top, 0.4), g = ctx.createGain();
    lp.frequency.setValueAtTime(top, t); lp.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 2), t + dec * 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.003);
    g.gain.exponentialRampToValueAtTime(ringLevel(peak, t, end, dec), end); g.gain.exponentialRampToValueAtTime(0.0001, rel);
    [0.9993, 1, 1.0008].forEach(function (r) { var o = ctx.createOscillator(); o.setPeriodicWave(pianoWave); o.frequency.value = freq * r; o.connect(lp); o.start(t); o.stop(rel + 0.05); });
    lp.connect(g); g.connect(out());
    noise(t, 700, peak * 0.25, 0.025, 'lowpass');
  }
  // Strings: a section - two saws a few cents apart per note through a warm low-pass, bowed in and out slowly, with a
  // vibrato that arrives late. Held.
  function strings(t, freq, peak, len) {
    var end = t + Math.max(0.2, len), att = Math.min(0.45, len * 0.5), lp = filt('lowpass', Math.min(5000, freq * 6), 0.5), g = ctx.createGain();
    var vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.2;
    vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(freq * 0.004, t + 0.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.setValueAtTime(peak, Math.max(t + att, end - 0.02)); g.gain.linearRampToValueAtTime(0.0001, end + 0.5);
    [0.997, 1.003].forEach(function (r) { var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * r; vg.connect(o.frequency); o.connect(lp); o.start(t); o.stop(end + 0.55); });
    vib.connect(vg); vib.start(t); vib.stop(end + 0.55); lp.connect(g); g.connect(out());
  }
  // Vibraphone: a struck metal bar - a pure fundamental, its 4x overtone dying fast, a mallet tick and the motor's
  // tremolo (a 5.5 Hz wobble in level). Rings long.
  function vibes(t, freq, peak) {
    var dec = Math.min(3, 1.2 + 400 / freq), g = ctx.createGain(), tr = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), o = ctx.createOscillator(), h = ctx.createOscillator(), hg = ctx.createGain();
    tr.gain.value = 0.8; lfo.frequency.value = 5.5; lg.gain.value = 0.2; lfo.connect(lg); lg.connect(tr.gain);
    o.frequency.value = freq; env(g, t, peak, 0.003, dec); o.connect(g); g.connect(tr);
    h.frequency.value = freq * 4; env(hg, t, peak * 0.22, 0.002, 0.3); h.connect(hg); hg.connect(tr);
    tr.connect(out()); o.start(t); o.stop(t + dec + 0.05); h.start(t); h.stop(t + 0.35); lfo.start(t); lfo.stop(t + dec + 0.05);
    noise(t, 3000, peak * 0.06, 0.008, 'bandpass');
  }
  // Pluck: the bright, short synth pluck of 2000s tech and corporate trance - two saws and a square an octave up
  // through a low-pass that snaps shut in under 200 ms. Melodic.
  function pluckSynth(t, freq, peak) {
    var lp = filt('lowpass', 400, 3), g = ctx.createGain();
    lp.frequency.setValueAtTime(Math.min(12000, freq * 12), t); lp.frequency.exponentialRampToValueAtTime(Math.max(200, freq * 1.2), t + 0.18);
    env(g, t, peak, 0.002, 0.32);
    [['sawtooth', 1, 1], ['sawtooth', 1.007, 0.6], ['square', 2, 0.25]].forEach(function (o) {
      var x = ctx.createOscillator(), xg = ctx.createGain(); x.type = o[0]; x.frequency.value = freq * o[1]; xg.gain.value = o[2]; x.connect(xg); xg.connect(lp); x.start(t); x.stop(t + 0.36); });
    lp.connect(g); g.connect(out());
  }
  // Supersaw: five saws spread wide (the trance chord), a low-pass, quick in, full while held. Held.
  function supersaw(t, freq, peak, len) {
    var end = t + Math.max(0.1, len), lp = filt('lowpass', Math.min(7000, 2200 + freq * 3), 0.6), g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.012); g.gain.setValueAtTime(peak, Math.max(t + 0.013, end - 0.02)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.18);
    [0.988, 0.995, 1, 1.005, 1.012].forEach(function (r) { var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * r; o.connect(lp); o.start(t); o.stop(end + 0.2); });
    lp.connect(g); g.connect(out());
  }
  // Stab: the 90s house chord stab - a square, a sine octave and a saw, band-passed bright, gone in 200 ms. Melodic.
  function stab(t, freq, peak) {
    var bp = filt('bandpass', Math.min(4000, freq * 4), 0.7), g = ctx.createGain(); env(g, t, peak, 0.003, 0.2);
    [['square', 1, 0.6], ['sine', 2, 0.5], ['sawtooth', 1.003, 0.4]].forEach(function (o) {
      var x = ctx.createOscillator(), xg = ctx.createGain(); x.type = o[0]; x.frequency.value = freq * o[1]; xg.gain.value = o[2]; x.connect(xg); xg.connect(bp); x.start(t); x.stop(t + 0.25); });
    bp.connect(g); g.connect(out());
  }
  // Upright bass: a plucked gut string - a triangle and a sine with a touch of octave, a woody low-pass that closes,
  // a finger thump, a short ring (the walking bass of a jazz trio). Melodic.
  function upright(t, freq, peak) {
    var lp = filt('lowpass', 1600, 0.8), g = ctx.createGain();
    lp.frequency.setValueAtTime(1600, t); lp.frequency.exponentialRampToValueAtTime(480, t + 0.25); env(g, t, peak, 0.006, 0.6);
    [['triangle', 1, 1], ['sine', 1, 0.8], ['sine', 2, 0.16]].forEach(function (o) {
      var x = ctx.createOscillator(), xg = ctx.createGain(); x.type = o[0]; x.frequency.value = freq * o[1]; xg.gain.value = o[2]; x.connect(xg); xg.connect(lp); x.start(t); x.stop(t + 0.68); });
    lp.connect(g); g.connect(out()); noise(t, 260, peak * 0.2, 0.03, 'bandpass');
  }
  // Reese: the drum-and-bass bass - two saws detuned so they beat and phase, slightly driven, a clean sine sub under
  // them, a low-pass that slowly opens and closes. Held.
  function reese(t, freq, peak, len) {
    var end = t + Math.max(0.1, len), lp = filt('lowpass', 480, 2), w = shaper(1.5), g = ctx.createGain(), sg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.35; lg.gain.value = 260; lfo.connect(lg); lg.connect(lp.frequency); sg.gain.value = 0.9;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01); g.gain.setValueAtTime(peak, Math.max(t + 0.011, end - 0.02)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
    [1, 1.011].forEach(function (r) { var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * 2 * r; o.connect(lp); o.start(t); o.stop(end + 0.1); });
    var sub = ctx.createOscillator(); sub.frequency.value = freq; sub.connect(sg); sg.connect(g); sub.start(t); sub.stop(end + 0.1);
    lp.connect(w); w.connect(g); g.connect(out()); lfo.start(t); lfo.stop(end + 0.1);
  }
  // ---- neurofunk voices (2026-12-31): basses that move while they sound, and a hard, dry kit. Each note is one small
  // chain, and nothing runs between notes. Filters and pitches that move all the time are dear on old laptops and phones,
  // so each different note is worked out once, away from the music (an OfflineAudioContext: the browser's own thread),
  // and kept as a short buffer: from then on it costs one buffer source and one gain. A song's notes are asked for as
  // it starts, a movement ahead (bakeSong); one that is not ready yet plays live, sounding the same.
  var BAKE = {bytes: 12582912, tail: 0.1, at: 0.002}, baked = {}, bakeOrder = [], bakeBytes = 0, bakeQ = [], baking = false;
  function bakeKey(id, freq, len) { return id + '|' + Math.round(freq * 16) + '|' + Math.round(len * 2000) + '|' + Math.round(stepDur * 4000) + '|' + ctx.sampleRate + (lfoNow ? '|' + lfoNow.id : ''); }
  function bake(id, build, freq, len) {
    var OAC = window.OfflineAudioContext, key = bakeKey(id, freq, len);
    if (!OAC || !noiseBuf || baked[key] !== undefined) return key;
    baked[key] = null; bakeQ.push({key: key, build: build, freq: freq, len: len, step: stepDur, lfo: lfoNow}); nextBake(); return key;
  }
  function nextBake() {
    if (baking || !bakeQ.length) return;
    var j = bakeQ.shift(), off, live = [ctx, stepDur, lfoNow];
    try {
      off = new window.OfflineAudioContext(1, Math.ceil((j.len + BAKE.tail) * live[0].sampleRate), live[0].sampleRate);
      ctx = off; stepDur = j.step; lfoNow = null;                                          // the voice builds its chain on this one
      j.build(BAKE.at, j.freq, j.len, j.lfo ? lfoChain(j.lfo, BAKE.at, j.len, off.destination, true) : off.destination);
    } catch (e) { off = null; } finally { ctx = live[0]; stepDur = live[1]; lfoNow = live[2]; }
    if (!off) { nextBake(); return; }                                         // this note simply stays live
    baking = true;
    var done = function (b) {
      baking = false;
      if (b) {
        baked[j.key] = b; bakeOrder.push(j.key); bakeBytes += b.length * 4;
        while (bakeBytes > BAKE.bytes && bakeOrder.length > 1) { var k = bakeOrder.shift(); bakeBytes -= baked[k].length * 4; delete baked[k]; }
      }
      nextBake();
    };
    off.startRendering().then(done, function () { done(null); });
  }
  // play a voice: its kept buffer, or live (into a gain, so both have the same level) while there is none
  function playBaked(id, build, t, freq, peak, len) {
    var b = baked[bake(id, build, freq, len)], g = ctx.createGain(), L = lfoNow; g.gain.value = peak;
    lfoNow = null; g.connect(out()); lfoNow = L;                                // the wobble is in the kept note already
    if (!b) { build(t, freq, len, L ? lfoChain(L, t, len, g, true) : g); return; }
    var n = ctx.createBufferSource(); n.buffer = b; n.connect(g); n.start(Math.max(0, t - BAKE.at));
  }
  /** Ask for every different note the baked voices play in a song (or movement). */
  function bakeSong(s) {
    if (!s || !s.parts) return;
    var keep = stepDur, held = lfoNow, base = +s.bpm || 100;
    Object.keys(s.parts).forEach(function (name) {
      var ins = INSTRUMENTS[name], pat = String(s.parts[name] || ''), key = keyOf(s, name); if (!ins || !ins.bake) return;
      for (var i = 0; i < pat.length; i++) {
        var c = pat.charAt(i), bar = Math.floor(i / 16), tb = s.tempo ? +s.tempo[bar] : 0, len; if (!/[1-9xod]/.test(c)) continue;
        stepDur = len = 60 / (tb >= 40 && tb <= 200 ? tb : base) / 4;
        for (var k = i + 1; ins.melodic && ins.held && k < pat.length && pat.charAt(k) === '-'; k++) len += stepDur;
        lfoNow = ins.melodic ? lfoFor(s, name, i, k - i) : null;
        ins.bake(ins.melodic ? freqOf(key, +c) * Math.pow(2, (s.shift ? +s.shift[bar] || 0 : 0) / 12) : 0, len);
      }
    });
    stepDur = keep; lfoNow = held;
  }
  // The low end is its own voice (sub): the moving basses are cut below ~140 Hz and never blur it.
  function heldEnv(g, t, end, peak, att, rel) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att);
    g.gain.setValueAtTime(peak, Math.max(t + att + 0.001, end - 0.012)); g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
  }
  // Sub: a clean sine that lands from a touch above its pitch, driven only enough for a third harmonic. Held.
  function cleanSub(t, freq, len, to) {
    var end = t + Math.max(0.06, len * 0.96), o = ctx.createOscillator(), w = shaper(0.8), g = ctx.createGain();
    o.frequency.setValueAtTime(freq * 1.35, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.03); heldEnv(g, t, end, 1, 0.006, 0.03);
    o.connect(w); w.connect(g); g.connect(to); o.start(t); o.stop(end + 0.05);
  }
  // Moving Reese: three saws, their phases pushed back and forth by a sine at half their pitch whose depth swells through
  // the note (phase modulation), driven, then two notches that travel in opposite directions - the hollow, turning
  // midrange - under a low-pass that opens and shuts once per note. Held; made for long notes.
  function neuroReese(t, freq, len, to) {
    var end = t + Math.max(0.1, len), stop = end + 0.1, mid = t + (end - t) * 0.55, w = shaper(9), hp = filt('highpass', 210, 0.6), g = ctx.createGain();
    var n1 = filt('notch', 320, 1.1), n2 = filt('notch', 1900, 1.1), lp = filt('lowpass', 600, 2.5), m = ctx.createOscillator(), mg = ctx.createGain();
    n1.frequency.setValueAtTime(260, t); n1.frequency.exponentialRampToValueAtTime(1300, end); n2.frequency.setValueAtTime(2100, t); n2.frequency.exponentialRampToValueAtTime(480, end);
    lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(4800, mid); lp.frequency.exponentialRampToValueAtTime(800, end);
    m.frequency.value = freq / 2; mg.gain.setValueAtTime(freq * 0.05, t); mg.gain.linearRampToValueAtTime(freq * 0.9, mid); mg.gain.linearRampToValueAtTime(freq * 0.1, end);
    m.connect(mg); m.start(t); m.stop(stop);
    [0.9915, 1, 1.0095].forEach(function (r) { var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * r; mg.connect(o.frequency); o.connect(w); o.start(t); o.stop(stop); });
    heldEnv(g, t, end, 1, 0.012, 0.07); w.connect(hp); hp.connect(n1); n1.connect(n2); n2.connect(lp); lp.connect(g); g.connect(to);
  }
  // Growl: the neurofunk talking bass. Two operators (a carrier whose phase a second oscillator shakes) into hard drive,
  // then two mouth formants. One slow oscillator, timed to the note, opens the mouth and deepens the modulation
  // together, so the timbre itself moves: 'yow' opens once per note, 'roll' chews on every step, 'tear' uses a clashing
  // ratio and a rising mouth - scraped metal. Held.
  var GROWLS = {
    yow: {ratio: 1, wave: 'sawtooth', index: 3.2, drive: 16, f1: 420, d1: 330, f2: 1250, d2: 1000, turns: 0.5, step: false},
    roll: {ratio: 0.5, wave: 'square', index: 2.4, drive: 22, f1: 560, d1: 380, f2: 1650, d2: 1050, turns: 1, step: true},
    tear: {ratio: 1.414, wave: 'sawtooth', index: 5.5, drive: 12, f1: 650, d1: 420, f2: 2100, d2: 1300, turns: 0.75, step: false}
  };
  function growl(kind, t, freq, len, to) {
    var K = GROWLS[kind], end = t + Math.max(0.07, len * 0.94), dur = end - t, stop = end + 0.05;
    var c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), lfo = ctx.createOscillator(), w = shaper(K.drive), hp = filt('highpass', 150, 0.7), lim = shaper(2.5), g = ctx.createGain();
    c.type = K.wave; c.frequency.setValueAtTime(freq * 1.06, t); c.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
    m.frequency.value = freq * K.ratio; lfo.frequency.value = K.step ? K.turns / stepDur : K.turns / dur;
    mg.gain.value = freq * K.index * 0.45; m.connect(mg); mg.connect(c.frequency);
    var li = ctx.createGain(); li.gain.value = freq * K.index * 0.4; lfo.connect(li); li.connect(mg.gain);
    c.connect(w); w.connect(hp); heldEnv(g, t, end, 1, 0.005, 0.03);
    [[K.f1, K.d1, 2.2, 1], [K.f2, K.d2, 2.2, 2.4]].forEach(function (f) {
      var bp = filt('bandpass', f[0], f[2]), d = ctx.createGain(), bg = ctx.createGain(); d.gain.value = f[1]; bg.gain.value = f[3];
      lfo.connect(d); d.connect(bp.frequency); hp.connect(bp); bp.connect(bg); bg.connect(lim); });
    var body = filt('lowpass', 260, 0.6), bd = ctx.createGain(); bd.gain.value = 0.22; hp.connect(body); body.connect(bd); bd.connect(lim);   // chest under the mouth
    lim.oversample = 'none'; lim.connect(g); g.connect(to);   // levelled last, so a growl is loud without peaks
    [c, m, lfo].forEach(function (o) { o.start(t); o.stop(stop); });
  }
  var growlOf = {yow: growl.bind(null, 'yow'), roll: growl.bind(null, 'roll'), tear: growl.bind(null, 'tear')};
  // Wobble bass: the raw, wide-open bass an LFO is made for - a saw and a square on the note, a saw an octave up,
  // and two quiet saws either side for width (quiet, so their beating never drowns a wobble), driven together. On its own it is a flat buzz; its LFO (instrument.lfo) does the talking.
  function wobbleBass(t, freq, len, to) {
    var end = t + Math.max(0.06, len - 0.015), stop = end + 0.05, w = shaper(5), hp = filt('highpass', 230, 0.7), mid = filt('peaking', 1100, 0.7, 9), g = ctx.createGain();
    [['sawtooth', 1, 0.55], ['sawtooth', 0.992, 0.17], ['sawtooth', 1.008, 0.17], ['square', 1, 0.2], ['sawtooth', 2, 0.16]].forEach(function (r) {
      var o = ctx.createOscillator(), og = ctx.createGain(); o.type = r[0]; og.gain.value = r[2];
      o.frequency.setValueAtTime(freq * r[1] * 1.04, t); o.frequency.exponentialRampToValueAtTime(freq * r[1], t + 0.025);
      o.connect(og); og.connect(w); o.start(t); o.stop(stop);
    });
    w.connect(hp); hp.connect(mid); mid.connect(g); heldEnv(g, t, end, 0.8, 0.004, 0.025); g.connect(to);   // the lows are the sub's; the wobble lives in the middle
  }
  // Riser: noise through a band-pass that climbs three octaves while it grows, with a saw climbing under it - the build
  // before a drop. It stops dead on the note's end. Held.
  function riser(t, freq, peak, len) {
    var end = t + Math.max(0.2, len), n = ctx.createBufferSource(), bp = filt('bandpass', 500, 1.6), g = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain(), lp = filt('lowpass', 1800, 1);
    n.buffer = noiseBuf; n.loop = true; bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(6500, end);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 4, end); og.gain.value = 0.22;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * 0.12, t + (end - t) * 0.25); g.gain.exponentialRampToValueAtTime(peak, end - 0.02); g.gain.linearRampToValueAtTime(0.0001, end);
    n.connect(bp); bp.connect(g); o.connect(lp); lp.connect(og); og.connect(g); g.connect(out()); n.start(t); n.stop(end + 0.02); o.start(t); o.stop(end + 0.02);
  }
  // The kit: a kick that is all punch (a fast fall to 50 Hz, driven, gone before the bass comes back) and a snare tuned
  // near 200 Hz with a cracking top - both short, so 174 BPM stays clear.
  function punchKick(t, freq, len, to) {
    var o = ctx.createOscillator(), g = ctx.createGain(), w = shaper(2.2); o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(88, t + 0.022); o.frequency.exponentialRampToValueAtTime(50, t + 0.11);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.002); g.gain.exponentialRampToValueAtTime(0.55, t + 0.07); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(w); w.connect(g); g.connect(to); o.start(t); o.stop(t + 0.19); noise(t, 3800, 0.3, 0.007, 'bandpass', to);
  }
  function crackSnare(t, freq, len, to) {
    drum(t, 330, 196, 0.13, 1, 'triangle', null, to); noise(t, 1900, 0.75, 0.15, 'bandpass', to); noise(t, 5200, 0.6, 0.09, 'highpass', to); noise(t + 0.004, 9000, 0.25, 0.02, 'highpass', to);
  }
  // the jazz and breaks kit
  function ride(t, peak) { noise(t, 6500, peak * 0.35, 0.7); tone(t, 4900, peak * 0.1, 0.25, 'sine', 1.47); }
  function brush(t, peak) { noise(t, 2600, peak, 0.15, 'bandpass'); noise(t + 0.02, 6000, peak * 0.4, 0.12); }
  function rim(t, peak) { tone(t, 1750, peak * 0.4, 0.035, 'triangle'); noise(t, 4200, peak * 0.5, 0.02, 'bandpass'); }
  function tamb(t, peak) { noise(t, 9000, peak * 0.5, 0.1); noise(t + 0.022, 9500, peak * 0.3, 0.06); }
  function breakSnare(t, peak) { drum(t, 245, 180, 0.07, peak * 0.85, 'triangle'); noise(t, 2400, peak, 0.12); noise(t, 6200, peak * 0.4, 0.05); }
  // Music box: a plucked steel tine - a pure fundamental, a quiet octave and a short, slightly inharmonic shimmer,
  // a tiny click, and a long ringing decay (the toy-box / celesta sound of gothic synth rock).
  function musicBox(t, freq, peak) {
    [[1, 1, 1.4], [2.001, 0.22, 0.6], [5.43, 0.07, 0.12]].forEach(function (h) {
      var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = freq * h[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * h[1], t + 0.003); g.gain.setTargetAtTime(0.0001, t + 0.01, h[2] / 4);
      o.connect(g); g.connect(out()); o.start(t); o.stop(t + h[2] * 1.6 + 0.05);
    });
    noise(t, 6000, peak * 0.05, 0.004);
  }
  // Choir: an "aah" - detuned saws on the root, fifth and octave through two vowel formants, a slow swell and a gentle
  // vibrato. Held: chords that breathe under the band.
  function choir(t, freq, peak, len) {
    var f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), end = t + Math.max(0.2, len);
    f1.type = 'bandpass'; f1.frequency.value = 760; f1.Q.value = 3; f2.type = 'bandpass'; f2.frequency.value = 1180; f2.Q.value = 4; lp.type = 'lowpass'; lp.frequency.value = 2600;
    var vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.2; vg.gain.value = freq * 0.006; vib.connect(vg); vib.start(t); vib.stop(end + 0.4);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(0.35, len * 0.4)); g.gain.setValueAtTime(peak, Math.max(t + 0.36, end - 0.05)); g.gain.linearRampToValueAtTime(0.0001, end + 0.3);
    [[1, 1], [1.004, 0.8], [0.996, 0.8], [1.5, 0.55], [2, 0.4]].forEach(function (r) {
      var o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = freq * r[0]; og.gain.value = r[1]; vg.connect(o.frequency);
      o.connect(og); og.connect(f1); og.connect(f2); o.start(t); o.stop(end + 0.35);
    });
    f1.connect(lp); f2.connect(lp); lp.connect(g); g.connect(out());
  }
  // Synth lead: a bright saw with a square an octave below (GM "bass + lead"), through a low-pass that closes - quick
  // arpeggios.
  function synthLead(t, freq, peak, len) {
    var lp = ctx.createBiquadFilter(), g = ctx.createGain(), d = Math.max(0.08, len * 0.95);
    lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(900, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.005); g.gain.setTargetAtTime(peak * 0.5, t + 0.02, 0.08); g.gain.setTargetAtTime(0.0001, t + d, 0.03);
    [['sawtooth', 1, 1], ['sawtooth', 1.007, 0.6], ['square', 0.5, 0.5]].forEach(function (r) { var o = ctx.createOscillator(), og = ctx.createGain(); o.type = r[0]; o.frequency.value = freq * r[1]; og.gain.value = r[2]; o.connect(og); og.connect(lp); o.start(t); o.stop(t + d + 0.2); });
    lp.connect(g); g.connect(out());
  }
  // Metal kick: tight and clicky for double-bass runs - a short, fast-falling thump with a hard beater click on top.
  function metalKick(t, peak) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.045);
    env(g, t, peak, 0.002, 0.15); o.connect(g); g.connect(out()); o.start(t); o.stop(t + 0.2);
    noise(t, 3500, peak * 0.45, 0.008, 'bandpass'); tone(t, 1100, peak * 0.12, 0.012, 'triangle');
  }
  // Crack: a snapping noise burst with a short metallic ring (no tones).
  function crack(t, peak) { noise(t, 2800, peak, 0.14, 'bandpass'); metal(t, peak * 0.5, [1830, 2970, 4130], 0.09); }
  // Distorted lead: two detuned saws driven hard into a waveshaper, then tamed with a low-pass.
  function distLead(t, freq, peak, len) {
    var w = shaper(40), lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01); g.gain.setValueAtTime(peak, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    [1, 1.008].forEach(function (r) { var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * r; o.connect(w); o.start(t); o.stop(t + len + 0.05); });
    w.connect(lp); lp.connect(g); g.connect(out());
  }
  // Didgeridoo: buzzing lips (a lightly driven saw that scoops up into pitch), a growl (fast wobble in loudness),
  // breath, and two mouth formants the tongue moves about three times a second - the "wah-wah" of a solo. Held.
  function didge(t, freq, peak, len, toot, deep) {
    var o = ctx.createOscillator(), w = shaper(5), mix = ctx.createGain(), g = ctx.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq * (toot ? 0.85 : 0.94), t); o.frequency.exponentialRampToValueAtTime(freq, t + (toot ? 0.06 : 0.11));
    var mouth = ctx.createOscillator(), mg = ctx.createGain(); mouth.type = 'triangle'; mouth.frequency.value = toot ? 7 : 3.3; mg.gain.value = 1; mouth.connect(mg);
    [[420, 6, 1, 230], [1450, 8, 0.6, 520], [2600, 10, 0.25, 300]].forEach(function (fm) { var bp = ctx.createBiquadFilter(), bg = ctx.createGain(), depth = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = fm[0]; bp.Q.value = fm[1]; bg.gain.value = fm[2]; depth.gain.value = fm[3];
      mg.connect(depth); depth.connect(bp.frequency); w.connect(bp); bp.connect(bg); bg.connect(mix); });
    var growl = ctx.createOscillator(), gg = ctx.createGain(), am = ctx.createGain(); growl.frequency.value = 27; gg.gain.value = 0.3; am.gain.value = 0.75;
    var body = ctx.createBiquadFilter(), bdg = ctx.createGain(); body.type = 'lowpass'; body.frequency.value = toot ? 400 : deep ? 130 : 180; bdg.gain.value = deep ? 0.4 : 0.1;   // the drone's own low body
    growl.connect(gg); gg.connect(am.gain); o.connect(w); w.connect(body); body.connect(bdg); bdg.connect(mix); mix.connect(am);
    var br = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), bgn = ctx.createGain(); br.buffer = noiseBuf; br.loop = true; bf.type = 'bandpass'; bf.frequency.value = 900; bgn.gain.value = 0.05;
    br.connect(bf); bf.connect(bgn); bgn.connect(am);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.04); g.gain.setValueAtTime(peak, t + Math.max(0.06, len - 0.08)); g.gain.linearRampToValueAtTime(0.0001, t + len);
    am.connect(g); g.connect(out());
    [o, mouth, growl, br].forEach(function (n) { n.start(t); n.stop(t + len + 0.05); });
  }
  // Buzz pad: a hard, buzzy chord - detuned saws on the root, fifth and octave, distorted, low end cut, upper mids lifted.
  function buzzPad(t, freq, peak, len) {
    var w = shaper(7), hp = ctx.createBiquadFilter(), pk = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 160; pk.type = 'peaking'; pk.frequency.value = 2200; pk.gain.value = 7; pk.Q.value = 0.8;
    [[1, 0], [1.007, 0], [1.498, 0], [2.003, 0], [0.996, 0]].forEach(function (r) { var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * r[0]; o.connect(w); o.start(t); o.stop(t + len + 0.1); });
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(0.35, len * 0.3)); g.gain.setValueAtTime(peak, t + len * 0.85); g.gain.linearRampToValueAtTime(0.0001, t + len);
    w.connect(hp); hp.connect(pk); pk.connect(g); g.connect(out());
  }
  // Pound: a hard industrial tom - a driven, pitch-dropping body, a slap of noise and a short metal ring.
  function pound(t, peak) {
    var o = ctx.createOscillator(), g = ctx.createGain(), w = shaper(6); o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(88, t + 0.14);
    env(g, t, peak, 0.002, 0.24); o.connect(w); w.connect(g); g.connect(out()); o.start(t); o.stop(t + 0.3);
    noise(t, 1400, peak * 0.45, 0.05, 'bandpass'); metal(t, peak * 0.12, [740, 1630], 0.1);
  }
  // Drop: a long sub fall that opens up a break (the floor gives way).
  function drop(t, peak) {
    var o = ctx.createOscillator(), g = ctx.createGain(), w = shaper(3), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    o.frequency.setValueAtTime(100, t); o.frequency.exponentialRampToValueAtTime(29, t + 1.5);
    env(g, t, peak, 0.01, 1.7); o.connect(w); w.connect(lp); lp.connect(g); g.connect(out()); o.start(t); o.stop(t + 1.8);
  }
  // Steam: a hiss that swells and cuts (a pressure valve).
  function steam(t, peak) {
    var n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noiseBuf; n.loop = true; f.type = 'highpass'; f.frequency.value = 3500;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.35); g.gain.setValueAtTime(peak, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    n.connect(f); f.connect(g); g.connect(out()); n.start(t); n.stop(t + 0.55);
  }
  // Gulls: a buzzing, distorted cry - a pitch that leaps up and sags, roughened by fast vibrato.
  function gulls(t, peak) {
    var base = 780 + Math.random() * 260, o = ctx.createOscillator(), g = ctx.createGain(), w = shaper(25), bp = ctx.createBiquadFilter(); o.type = 'sawtooth';
    var vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 34; vg.gain.value = base * 0.06; vib.connect(vg); vg.connect(o.frequency);
    o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * 1.7, t + 0.07); o.frequency.exponentialRampToValueAtTime(base * 0.8, t + 0.42);
    bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 1.5; env(g, t, peak, 0.02, 0.45);
    o.connect(w); w.connect(bp); bp.connect(g); g.connect(out()); o.start(t); vib.start(t); o.stop(t + 0.5); vib.stop(t + 0.5);
  }
  var INSTRUMENTS = {
    bongo_hi: {label: 'Bongo high', play: function (t, v) { drum(t, 470, 330, 0.12, 0.5 * v, 'sine', [3200, 0.12 * v, 0.02]); }},
    bongo_lo: {label: 'Bongo low', play: function (t, v) { drum(t, 300, 210, 0.16, 0.55 * v, 'sine', [2400, 0.1 * v, 0.02]); }},
    conga: {label: 'Conga', play: function (t, v) { drum(t, 230, 165, 0.26, 0.6 * v, 'sine', [1800, 0.14 * v, 0.03]); }},
    djembe: {label: 'Djembe', play: function (t, v) { drum(t, 180, 95, 0.32, 0.7 * v, 'sine', [1500, 0.2 * v, 0.04]); }},
    tom_hi: {label: 'Jungle tom high', play: function (t, v) { drum(t, 160, 110, 0.35, 0.6 * v, 'triangle'); }},
    tom_lo: {label: 'Jungle tom low', play: function (t, v) { drum(t, 105, 62, 0.45, 0.75 * v, 'triangle'); }},
    kick: {label: 'Kick', play: function (t, v) { drum(t, 120, 42, 0.32, 0.8 * v, 'sine'); }},
    shaker: {label: 'Shaker', play: function (t, v) { noise(t, 6500, 0.12 * v, 0.05); }},
    clave: {label: 'Clave', play: function (t, v) { tone(t, 2100, 0.22 * v, 0.05, 'sine'); }},
    kalimba: {label: 'Kalimba', melodic: true, oct: 1, play: function (t, v, f) { tone(t, f * 2, 0.22 * v, 0.7, 'sine', 4.1); }},
    marimba: {label: 'Marimba', melodic: true, oct: 1, play: function (t, v, f) { tone(t, f * 2, 0.26 * v, 0.4, 'sine', 3.9); }},
    bass: {label: 'Bass', melodic: true, oct: -1, play: function (t, v, f) { tone(t, f / 2, 0.36 * v, 0.34, 'triangle'); }},
    pad: {label: 'Pad', melodic: true, held: true, play: function (t, v, f, len) { pad(t, f, 0.05 * v, len); }},
    snare: {label: 'Snare', play: function (t, v) { drum(t, 210, 150, 0.09, 0.35 * v, 'triangle'); noise(t, 1800, 0.3 * v, 0.14); }},
    hat: {label: 'Hi-hat', play: function (t, v) { noise(t, 8500, 0.1 * v, 0.03); }},
    hat_open: {label: 'Open hi-hat', play: function (t, v) { noise(t, 7500, 0.08 * v, 0.2); }},
    crash: {label: 'Crash', play: function (t, v) { noise(t, 5000, 0.12 * v, 0.9); }},
    synth_bass: {label: 'Synth bass', melodic: true, oct: -2, play: function (t, v, f) { synth(t, f / 4, 0.34 * v, 0.3, 'sawtooth', 900, 160, [1, 1.006]); }},
    horn: {label: 'Horn', melodic: true, play: function (t, v, f) { synth(t, f, 0.13 * v, 0.32, 'sawtooth', 2400, 600, [1, 1.004]); }},
    brass: {label: 'Brass', melodic: true, play: function (t, v, f) { synth(t, f, 0.1 * v, 0.3, 'square', 1800, 450, [0.997, 1.003]); }},
    boom: {label: 'Boom', play: function (t, v) { boom(t, 0.36 * v); }},
    deep_kick: {label: 'Deep kick', play: function (t, v) { deepKick(t, 0.62 * v); }},
    music_box: {label: 'Music box', melodic: true, oct: 1, play: function (t, v, f) { musicBox(t, f * 2, 0.42 * v); }},
    music_box_2: {label: 'Music box (2nd line)', melodic: true, oct: 1, play: function (t, v, f) { musicBox(t, f * 2, 0.42 * v); }},
    choir: {label: 'Choir', melodic: true, held: true, play: function (t, v, f, len) { choir(t, f, 0.13 * v, len); }},
    synth_lead: {label: 'Synth lead', melodic: true, held: true, play: function (t, v, f, len) { synthLead(t, f, 0.17 * v, len); }},
    metal_kick: {label: 'Metal kick', play: function (t, v) { metalKick(t, 0.8 * v); }},
    clean_guitar: {label: 'Clean guitar', melodic: true, play: function (t, v, f) { cleanGuitar(t, f, 0.5 * v); }},
    clean_guitar_2: {label: 'Clean guitar (2nd line)', melodic: true, play: function (t, v, f) { cleanGuitar(t, f, 0.5 * v); }},
    bass_808: {label: '808', melodic: true, held: true, oct: -1, play: function (t, v, f, len) { bass808(t, f / 2, 0.5 * v, len, 2.5); }},
    bass_808_dirty: {label: '808 (dirty)', melodic: true, held: true, oct: -1, play: function (t, v, f, len) { bass808(t, f / 2, 0.32 * v, len, 14); }},
    cowbell: {label: 'Cowbell', melodic: true, oct: 2, play: function (t, v, f) { cowbell(t, f * 4, 0.26 * v); }},
    clap: {label: 'Clap', play: function (t, v) { clap(t, 0.9 * v); }},
    dist_guitar: {label: 'Distorted guitar', melodic: true, held: true, play: function (t, v, f, len) { distGuitar(t, f, 0.34 * v, len); }},
    sub_pump: {label: 'Sub (pumping)', melodic: true, held: true, oct: -1, play: function (t, v, f, len) { subPump(t, f / 2, 0.42 * v, len); }},
    crack: {label: 'Metal crack', play: function (t, v) { crack(t, 1.4 * v); }},
    clank: {label: 'Clank', play: function (t, v) { metal(t, 0.5 * v, [523, 1311, 2207, 3460], 0.26); }},
    pound: {label: 'Pound (industrial tom)', play: function (t, v) { pound(t, 0.5 * v); }},
    drop: {label: 'Sub drop', play: function (t, v) { drop(t, 0.3 * v); }},
    steam: {label: 'Steam', play: function (t, v) { steam(t, 0.07 * v); }},
    dist_lead: {label: 'Distorted lead', melodic: true, play: function (t, v, f) { distLead(t, f, 0.1 * v, 0.34); }},
    didge: {label: 'Didgeridoo', melodic: true, held: true, oct: -1, play: function (t, v, f, len) { didge(t, f / 2, 0.7 * v, len); }},
    didge_deep: {label: 'Didgeridoo (deep)', melodic: true, held: true, oct: -2, play: function (t, v, f, len) { didge(t, f / 4, 0.42 * v, len, false, true); }},
    didge_toot: {label: 'Didgeridoo toot', melodic: true, play: function (t, v, f) { didge(t, f, 0.45 * v, 0.2, true); }},
    square_bass: {label: 'Square buzz', melodic: true, held: true, oct: -1, play: function (t, v, f, len) { square(t, f / 2, 0.17 * v, len * 0.92); }},
    square_beep: {label: 'Square beep', melodic: true, play: function (t, v, f) { square(t, f * 2, 0.035 * v, 0.09); }},
    buzz_pad: {label: 'Buzz pad', melodic: true, held: true, play: function (t, v, f, len) { buzzPad(t, f, 0.035 * v, len); }},
    gulls: {label: 'Gulls', play: function (t, v) { gulls(t, 0.12 * v); }},
    cuica: {label: 'Cuica', play: function (t, v) { cuica(t, 0.17 * v); }},
    cuica_wail: {label: 'Cuica wail', play: function (t, v) { cuicaWail(t, 1.3 * v); }},
    birds: {label: 'Birds', chance: 0.45, play: function (t, v) { birds(t, 0.09 * v); }},
    harpsichord: {label: 'Harpsichord', melodic: true, play: function (t, v, f) { harpsichord(t, f, 0.5 * v); }},
    guzheng: {label: 'Guzheng', melodic: true, held: true, play: function (t, v, f, len) { guzheng(t, f, 0.42 * v, len); }},
    guzheng_slide: {label: 'Guzheng (slide up)', melodic: true, held: true, play: function (t, v, f, len) { guzheng(t, f, 0.42 * v, len, true); }},
    koto: {label: 'Koto', melodic: true, play: function (t, v, f) { koto(t, f, 0.45 * v); }},
    taiko: {label: 'Taiko', play: function (t, v) { taiko(t, 0.42 * v); }},
    taiko_rim: {label: 'Taiko rim', play: function (t, v) { taikoRim(t, 1.3 * v); }},
    boop: {label: 'Boop', melodic: true, oct: 1, play: function (t, v, f) { boop(t, f * 2, 0.3 * v); }},
    fm_bell: {label: 'FM bell', melodic: true, oct: 1, play: function (t, v, f) { fmBell(t, f * 2, 0.11 * v); }},
    cyber_pad: {label: 'Cyber pad', melodic: true, held: true, play: function (t, v, f, len) { cyberPad(t, f, 0.045 * v, len); }},
    pulse_arp: {label: 'Pulse arp', melodic: true, play: function (t, v, f) { pulseArp(t, f, 0.16 * v); }},
    fridge_hum: {label: 'Fridge hum', melodic: true, held: true, oct: -2, play: function (t, v, f, len) { fridgeHum(t, f, 0.075 * v, len); }},
    // Lucky Monkey's own voices, exactly as the game synthesized them (louder by the engine's master ratio):
    lm_bongo_hi: {label: 'Bongo high (Lucky Monkey)', play: function (t, v) { drum(t, 420, 300, 0.18, 0.31 * v, 'sine', [2500, 0.16 * v, 0.03]); }},
    lm_bongo_lo: {label: 'Bongo low (Lucky Monkey)', play: function (t, v) { drum(t, 280, 190, 0.18, 0.31 * v, 'sine', [1500, 0.16 * v, 0.03]); }},
    lm_marimba: {label: 'Marimba (Lucky Monkey)', melodic: true, oct: 1, play: function (t, v, f) { tone(t, f * 2, 0.17 * v, 0.5, 'sine'); tone(t, f * 8, 0.045 * v, 0.09, 'sine'); }},
    lm_tom: {label: 'Low tom (Lucky Monkey)', play: function (t, v) { drum(t, 110, 50, 0.35, 0.42 * v, 'sine'); }},
    lm_shaker: {label: 'Shaker (Lucky Monkey)', play: function (t, v) { noise(t, 6500, 0.07 * v, 0.05); }},
    // the city voices (2026-12-14). `chord`: the scale steps stacked on each note (0, 2, 4 = a triad; 6 adds the 7th)
    epiano: {label: 'Electric piano', melodic: true, held: true, play: function (t, v, f, len) { ePiano(t, f, 0.24 * v, len); }},
    epiano_chords: {label: 'Electric piano chords', melodic: true, held: true, chord: [0, 2, 4, 6], play: function (t, v, f, len) { ePiano(t, f, 0.12 * v, len); }},
    piano: {label: 'Piano', melodic: true, held: true, play: function (t, v, f, len) { piano(t, f, 0.11 * v, len); }},
    piano_chords: {label: 'Piano chords', melodic: true, held: true, chord: [0, 2, 4], play: function (t, v, f, len) { piano(t, f, 0.065 * v, len); }},
    strings: {label: 'Strings', melodic: true, held: true, chord: [0, 2, 4], play: function (t, v, f, len) { strings(t, f, 0.028 * v, len); }},
    vibes: {label: 'Vibraphone', melodic: true, oct: 1, play: function (t, v, f) { vibes(t, f * 2, 0.3 * v); }},
    pluck: {label: 'Pluck synth', melodic: true, play: function (t, v, f) { pluckSynth(t, f, 0.26 * v); }},
    supersaw: {label: 'Supersaw chords', melodic: true, held: true, chord: [0, 2, 4], play: function (t, v, f, len) { supersaw(t, f, 0.035 * v, len); }},
    stab: {label: 'House stab', melodic: true, chord: [0, 2, 4], play: function (t, v, f) { stab(t, f, 0.26 * v); }},
    upright: {label: 'Upright bass', melodic: true, oct: -1, play: function (t, v, f) { upright(t, f / 2, 0.42 * v); }},
    reese: {label: 'Reese bass', melodic: true, held: true, oct: -2, play: function (t, v, f, len) { reese(t, f / 4, 0.2 * v, len); }},
    ride: {label: 'Ride cymbal', play: function (t, v) { ride(t, 0.2 * v); }},
    brush: {label: 'Brush snare', play: function (t, v) { brush(t, 0.3 * v); }},
    rim: {label: 'Rim click', play: function (t, v) { rim(t, 0.5 * v); }},
    tamb: {label: 'Tambourine', play: function (t, v) { tamb(t, 0.2 * v); }},
    break_snare: {label: 'Break snare', play: function (t, v) { breakSnare(t, 0.36 * v); }},
    // the neurofunk voices (2026-12-31)
    clean_sub: {label: 'Clean sub', melodic: true, held: true, oct: -2, bake: function (f, len) { bake('sub', cleanSub, f / 4, len); }, play: function (t, v, f, len) { playBaked('sub', cleanSub, t, f / 4, 0.2 * v, len); }},
    neuro_reese: {label: 'Moving Reese', melodic: true, held: true, oct: -1, bake: function (f, len) { bake('reese', neuroReese, f / 2, len); }, play: function (t, v, f, len) { playBaked('reese', neuroReese, t, f / 2, 0.24 * v, len); }},
    growl: {label: 'Growl bass', melodic: true, held: true, oct: -1, bake: function (f, len) { bake('yow', growlOf.yow, f / 2, len); }, play: function (t, v, f, len) { playBaked('yow', growlOf.yow, t, f / 2, 0.33 * v, len); }},
    growl_roll: {label: 'Growl bass (rolling)', melodic: true, held: true, oct: -1, bake: function (f, len) { bake('roll', growlOf.roll, f / 2, len); }, play: function (t, v, f, len) { playBaked('roll', growlOf.roll, t, f / 2, 0.33 * v, len); }},
    growl_tear: {label: 'Growl bass (tearing)', melodic: true, held: true, oct: -1, bake: function (f, len) { bake('tear', growlOf.tear, f / 2, len); }, play: function (t, v, f, len) { playBaked('tear', growlOf.tear, t, f / 2, 0.36 * v, len); }},
    wobble_bass: {label: 'Wobble bass', melodic: true, held: true, oct: -1, lfo: {rate: '2', shape: 'sine', depth: 0.8, open: 4200, bite: 0.5}, bake: function (f, len) { bake('wob', wobbleBass, f / 2, len); }, play: function (t, v, f, len) { playBaked('wob', wobbleBass, t, f / 2, 0.3 * v, len); }},
    riser: {label: 'Riser', melodic: true, held: true, play: function (t, v, f, len) { riser(t, f, 0.12 * v, len); }},
    punch_kick: {label: 'Punch kick', bake: function () { bake('kick', punchKick, 0, 0.19); }, play: function (t, v) { playBaked('kick', punchKick, t, 0, 0.36 * v, 0.19); }},
    crack_snare: {label: 'Crack snare', bake: function () { bake('snare', crackSnare, 0, 0.21); }, play: function (t, v) { playBaked('snare', crackSnare, t, 0, 0.42 * v, 0.21); }}
  };
  // Cuica: the friction drum's "whoop", a pitch glide up then down (Lucky Monkey).
  function cuica(t, peak) {
    var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'triangle';
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2;
    o.frequency.setValueAtTime(380, t); o.frequency.exponentialRampToValueAtTime(760, t + 0.09); o.frequency.exponentialRampToValueAtTime(420, t + 0.24);
    env(g, t, peak, 0.02, 0.24); o.connect(f); f.connect(g); g.connect(out()); o.start(t); o.stop(t + 0.32);
  }
  // Birds: a few chirps that slide up, or a quick trill (Lucky Monkey).
  function birds(t, peak) {
    var base = 1800 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4), trill = Math.random() < 0.4;
    for (var k = 0; k < n; k++) {
      var at = t + k * (trill ? 0.06 : 0.14), o = ctx.createOscillator(), g = ctx.createGain(), d = trill ? 0.05 : 0.11;
      o.frequency.setValueAtTime(base * (trill ? 1 : 0.8), at); o.frequency.exponentialRampToValueAtTime(base * (trill ? 1.15 : 1.3), at + d * 0.85);
      env(g, at, peak, 0.004, d); o.connect(g); g.connect(out()); o.start(at); o.stop(at + d + 0.05);
    }
  }
  // The bed: a warm low drone (two detuned saws + a soft fifth through a slowly breathing low-pass), for songs with
  // `bed: true`. Its loudness and brightness follow the intensity.
  var bed = null;
  // the cuica as an effect: lower, longer and eerier than the drum - a moan that rises, wavers and falls away
  function cuicaWail(t, peak) {
    var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
    o.type = 'triangle'; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 1.4;
    o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(640, t + 0.16); o.frequency.exponentialRampToValueAtTime(230, t + 0.55);
    vib.frequency.value = 7; vg.gain.value = 14; vib.connect(vg); vg.connect(o.frequency);
    env(g, t, peak, 0.03, 0.55); o.connect(f); f.connect(g); g.connect(out()); o.start(t); vib.start(t); o.stop(t + 0.65); vib.stop(t + 0.65);
  }
  function bedOn(s) {
    if (bed || !s.bed) return;
    var g = ctx.createGain(), lp = ctx.createBiquadFilter(), f0 = 440 * Math.pow(2, ((s.bedRoot || s.root || 57) - 69) / 12) / 4;
    g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 220; lp.Q.value = 0.7;
    var oscs = [[f0, 'sawtooth', 1], [f0 * 1.005, 'sawtooth', 1], [f0 * 1.498, 'sine', 0.4]].map(function (x) {
      var o = ctx.createOscillator(), og = ctx.createGain(); o.type = x[1]; o.frequency.value = x[0]; og.gain.value = x[2];
      o.connect(og); og.connect(lp); o.start(); return o; });
    var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 60; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    lp.connect(g); g.connect(master); bed = {g: g, lp: lp, oscs: oscs.concat([lfo])};
  }
  function bedLevel() {
    if (!bed) return; var now = ctx.currentTime;
    bed.g.gain.setTargetAtTime(intensity > 0 ? (0.05 + intensity * 0.02) * ((song && song.bedGain) || 1) : 0, now, 1.2);
    bed.lp.frequency.setTargetAtTime(200 + intensity * 320, now, 1.5);
  }
  function bedOff() { if (!bed) return; var b = bed; bed = null; b.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); window.setTimeout(function () { b.oscs.forEach(function (o) { try { o.stop(); } catch (e) {} }); }, 1500); }

  // ---- the sequencer -------------------------------------------------------------------------------------------
  // Ghost grooves (song.ghosts 0-1, songs without `exact`): each seed picks its own ghost steps per drum - a few quiet
  // hits on fixed steps of the bar, so a shuffle (a new seed) gives the song a different groove that repeats, not noise.
  // Its own random stream: songs without `ghosts` play exactly as before.
  var GHOSTABLE = /bongo|conga|djembe|tom|shaker|clave|snare|hat/;
  function grooveOf(s) {
    var amt = s && !s.exact ? Math.max(0, Math.min(1, +s.ghosts || 0)) : 0; if (!amt) return null;
    var r = rng(((s.seed || 1) * 7919) ^ 0x5bd1e995), out = {};
    Object.keys(s.parts).forEach(function (name) {
      if (!GHOSTABLE.test(name) || !INSTRUMENTS[name] || INSTRUMENTS[name].melodic) return;
      var pat = String(s.parts[name] || ''), open = [];
      for (var i = 0; i < 16; i++) { var c = pat.charAt(i % pat.length); if (c === '.' || c === '') open.push(i); }
      var n = Math.round(amt * (1 + r() * 3)), steps = {};
      for (var k = 0; k < n && open.length; k++) { var j = Math.floor(r() * open.length); steps[open.splice(j, 1)[0]] = 0.18 + r() * 0.17; }
      out[name] = steps;
    });
    return {amt: amt, steps: out};
  }
  function rng(seed) { var x = seed >>> 0 || 1; return function () { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; }; }
  // A part may have its own key (song.keys[part] = {root, scale}): e.g. a chromatic music-box line over a band in D locrian.
  function keyOf(song, part) { var k = song.keys && song.keys[part]; return k && k.root >= 24 && k.root <= 96 && SCALES[k.scale] ? {root: +k.root, scale: k.scale} : song; }
  function freqOf(song, degree) { var sc = SCALES[song.scale] || SCALES.minor, d = degree - 1, oct = Math.floor(d / sc.length); return 440 * Math.pow(2, ((song.root || 57) + sc[((d % sc.length) + sc.length) % sc.length] + 12 * oct - 69) / 12); }
  var song = null, step = 0, played = 0, nextAt = 0, timer = 0, rand = null, groove = null, grand = null, stepFns = [], vol = 0.4, muted = false, intensity = 1;
  function barsOf(s) { return Math.max(1, Math.min(16, +s.bars || 1)); }
  function noteName(s, degree, octShift, semis) {   // octShift: the instrument's octave (marimba +1, bass -1); semis: the bar's key change
    var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], sc = SCALES[s.scale] || SCALES.minor, d = degree - 1, oct = Math.floor(d / sc.length);
    var midi = (s.root || 57) + sc[((d % sc.length) + sc.length) % sc.length] + 12 * oct; midi += 12 * (octShift || 0) + (+semis || 0); return NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
  }
  function level() { return muted ? 0 : vol * vol * 0.9; }
  // Linked songs: a song may name `next` (a song id); when it ends, the engine plays on into that song.
  // Engine.resolve(id) can supply the song object (the music page hands over the copy it is editing).
  var songFns = [];
  // a song's movements: the very objects in song.movements (so the music page's edits play at once), each told its
  // place: __parent / __index and an id "<song>~<n>" and a title "Song · Movement", all non-enumerable (not saved)
  function movementsOf(s) {
    if (!s || !Array.isArray(s.movements)) return [];
    return s.movements.filter(function (m) { return m && m.parts; }).map(function (m, i) {
      var def = function (k, v) { Object.defineProperty(m, k, {value: v, configurable: true, writable: true, enumerable: false}); };
      def('__parent', s); def('__index', i);
      if (!Object.prototype.hasOwnProperty.call(m, 'id') || !Object.getOwnPropertyDescriptor(m, 'id').enumerable) def('id', s.id + '~' + i);
      if (!Object.prototype.hasOwnProperty.call(m, 'title') || !Object.getOwnPropertyDescriptor(m, 'title').enumerable) def('title', s.title + ' · ' + (m.name || 'Part ' + (i + 1)));
      ['artist', 'genre', 'mood'].forEach(function (k) { if (m[k] == null && s[k] != null) def(k, s[k]); });
      return m;
    });
  }
  /** What to play for a song: its movement `at` (default the first), or the song itself. */
  function playable(s, at) { var mv = movementsOf(s); return mv.length ? mv[Math.max(0, Math.min(mv.length - 1, +at || 0))] : s; }
  function repeatOf(s) { return Math.max(1, Math.min(16, Math.round(+(s && s.repeat) || 1))); }
  function nextOf(s) {
    if (s && s.__parent) { var mv = movementsOf(s.__parent); return mv.length ? mv[(s.__index + 1) % mv.length] : null; }   // the next movement (wraps)
    if (!s || !s.next) return null;
    var n = (Engine.resolve && Engine.resolve(s.next)) || allSongs().find(function (x) { return x.id === s.next; });
    return n && isSong(n) ? playable(n) : null;
  }
  function schedule() {
    // a throttled tab (timers slowed) can fall behind: skip the missed time rather than play it all at once; while the
    // tab is hidden, plan further ahead so background timers (about once a second) keep the music unbroken
    if (nextAt < ctx.currentTime - 0.25) nextAt = ctx.currentTime + 0.05;
    var ahead = document.hidden ? 1.5 : 0.12;
    syncSamples();
    while (nextAt < ctx.currentTime + ahead) {
      var total = 16 * barsOf(song);
      if (step > 0 && step % total === 0 && ++played >= repeatOf(song)) {   // played it `repeat` times: on to the next part
        played = 0;
        var nx = nextOf(song);
        if (nx && nx !== song) {
          var sameBed = bed && nx.bed && (nx.bedRoot || nx.root) === (song.bedRoot || song.root);   // linked parts on one drone: it carries on
          song = nx; step = 0; total = 16 * barsOf(song); groove = grooveOf(song); grand = rng(((song.seed || 1) * 104729) >>> 0); if (!sameBed) { bedOff(); bedOn(song); } bedLevel();
          prefetchSongSamples(nextOf(song));
          songFns.forEach(function (fn) { try { fn(nx); } catch (e) {} });
        }
      }
      var tb = song.tempo ? +song.tempo[Math.floor((step % total) / 16)] : 0;               // a bar's own tempo (song.tempo)
      var dur = 60 / ((tb >= 40 && tb <= 200 ? tb : song.bpm || 100) + (song.bpmRise || 0) * Math.min(intensity, 1.4) / 1.4) / 4;
      var g = step % total, s = g % 16, bar = Math.floor(step / 16), fill = bar % 4 === 3 && s >= 12;
      // the echo: a dotted eighth, unless the song sets its own (echoTime in steps 1-8, echoFeedback 0-0.8, echoTone Hz)
      var es = Math.max(1, Math.min(8, +song.echoTime || 3)), dt = Math.min(1.4, dur * es);
      var efb = song.echoFeedback != null ? Math.max(0, Math.min(0.8, +song.echoFeedback || 0)) : 0.38;
      var etn = song.echoTone ? Math.max(400, Math.min(6000, +song.echoTone)) : 2600;
      if (Math.abs(echo.d.delayTime.value - dt) > 0.002) echo.d.delayTime.setTargetAtTime(dt, ctx.currentTime, 0.05);
      if (Math.abs(echo.fb.gain.value - efb) > 0.005) echo.fb.gain.setTargetAtTime(efb, ctx.currentTime, 0.1);
      if (Math.abs(echo.lp.frequency.value - etn) > 5) echo.lp.frequency.setTargetAtTime(etn, ctx.currentTime, 0.1);
      stepDur = dur;
      if (song.pump && Object.keys(song.parts).some(function (k) { var p = String(song.parts[k] || ''); return /kick/.test(k) && INSTRUMENTS[k] && /[xd]/.test(p.charAt(g % p.length)); })) pumpHit(nextAt, dur);
      Object.keys(song.parts).forEach(function (name) {
        var ins = INSTRUMENTS[name], pat = String(song.parts[name] || ''); if (!ins || !pat) return;
        send = song.echo ? Math.max(0, Math.min(0.6, +song.echo[name] || 0)) : 0;          // how much of this part echoes
        spaceSend = song.space ? Math.max(0, Math.min(0.6, +song.space[name] || 0)) : 0;    // and how much goes to the space
        glitchAmt = song.glitch ? Math.max(0, Math.min(1, +song.glitch[name] || 0)) : 0;    // a sample's glitch echo
        pumpAmt = song.pump ? Math.max(0, Math.min(1, +song.pump[name] || 0)) : 0; lfoNow = null;   // and how much of it ducks under the kick
        var mix = song.mix && song.mix[name] != null ? Math.max(0, Math.min(1.5, +song.mix[name])) : 1;   // this part's volume
        if (!mix) return;
        if (song.layers && song.layers[name] != null && intensity < song.layers[name]) return;   // not loud enough yet
        var at0 = g % pat.length, c = pat.charAt(at0);
        if (ins.melodic) {
          if (!/[1-9]/.test(c)) return;
          var len = dur; if (ins.held) { for (var k = at0 + 1; k < pat.length && pat.charAt(k) === '-'; k++) len += dur; }
          lfoNow = lfoFor(song, name, g, Math.round(len / dur)); noteAt = nextAt; noteLen = len;
          var deg = +c + (!song.exact && rand() < 0.12 ? (rand() < 0.5 ? 1 : -1) : 0);   // a passing note now and then
          if (groove && grand() < groove.amt * 0.08) deg += grand() < 0.5 ? 2 : -1;        // a ghost-groove song wanders a little more
          var semis = song.shift ? (+song.shift[Math.floor(g / 16)] || 0) : 0;            // this bar's key change
          var key = keyOf(song, name), sh = Math.pow(2, semis / 12), vel = (0.85 + rand() * 0.15) * mix;
          if (ins.chord) {                                                                   // a chord on the note: close voicing,
            var nsc = (SCALES[key.scale] || SCALES.minor).length;                            // tones above degree 10 fold down an octave
            ins.chord.forEach(function (o) { var d = deg + o; while (o && d > 10) d -= nsc; ins.play(nextAt, vel, freqOf(key, d) * sh, len); });
            return;
          }
          ins.play(nextAt, vel, freqOf(key, deg) * sh, len);
          return;
        }
        var v = c === 'x' || c === 'd' ? 1 : c === 'o' ? 0.55 : 0;
        if (v && ins.chance && rand() > ins.chance) v = 0;                                  // birds call now and then
        if (!song.exact) {
        if (!v && fill && /tom|conga|djembe|bongo/.test(name) && rand() < 0.45) v = 0.6;   // fills at the end of every fourth bar
        if (!v && rand() < 0.03 && /bongo|conga|shaker/.test(name)) v = 0.3;               // ghost notes
        if (!v && groove && groove.steps[name] && groove.steps[name][s] && grand() < 0.55 + groove.amt * 0.4) v = groove.steps[name][s];   // this seed's ghost groove
        if (v && rand() < 0.04 && c !== 'x') v = 0;                                          // the odd drop
        }
        v *= mix;
        if (v) ins.play(nextAt + (rand() - 0.5) * 0.006, v);
        if (v && c === 'd') ins.play(nextAt + (song.exact ? dur : dur * (s % 2 ? 0.94 : 1.06)) / 2, v * 0.8);   // the half beat
      });
      send = 0; spaceSend = 0; glitchAmt = 0; pumpAmt = 0; lfoNow = null;
      var at = nextAt, st = s, gst = g;
      stepFns.forEach(function (fn) { try { fn(st, at, gst); } catch (e) {} });          // step in bar, time, step in song
      nextAt += song.exact ? dur : dur * (s % 2 ? 0.94 : 1.06);                              // a little swing (not for exact songs)
      step++;
    }
  }
  // ---- samples: short compressed recordings (<= 5 s) as instruments --------------------------------------------
  // A sample is one more kind of instrument, never a kind of song: its part is named smp_<id> and plays on the same
  // step grid (x loud, o soft, d double), with the same volume (song.mix) and echo (song.echo). Songs reference samples
  // by id; the audio lives in a catalog, never in the song. Catalog entries come from window.FridgeMusicSamples (a
  // site's bundled manifest: id, name, category, src: [{src: '/assets/samples/x.opus', type}, ...]) and from samples
  // saved in this browser (IndexedDB 'fridge-music' / 'samples', added with Engine.addSample).
  // Rules: a sample is fetched and decoded once and reused; a hit whose sample is not ready yet is skipped (the clock
  // never waits); bounded voices, fetches and decoded memory; bad files are rejected, not trimmed; failures retry slowly.
  var SAMPLE = {seconds: 5, slack: 0.08 /* encoder padding (MP3 adds ~50 ms) */, encoded: 262144, decoded: 2621440,
    cache: 16 * 1048576, voices: 16, perSample: 4, fetches: 4, timeout: 10000, retryMs: 60000, tries: 3,
    embed: 32768, embedSong: 163840, embedCount: 8, importMax: 8388608};   // an import is compressed from a file of up to 8 MB   // samples carried inside a song (song.samples): per sample, per song
  // A song may carry its own samples: song.samples = {id: {name, data: 'data:audio/ogg;codecs=opus;base64,...'}}. They
  // are read only from the song itself (never a URL), checked like any other sample, and shown under "In this song".
  var DATA_URI = /^data:audio\/(ogg|webm|mpeg|mp4|wav)(;codecs=[a-z0-9.]+)?;base64,([A-Za-z0-9+\/]+={0,2})$/;
  function b64bytes(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function bytesB64(buf) { var u = new Uint8Array(buf), s = '', i; for (i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  function songSamples(s) {    // register the samples a song carries; returns how many were usable
    if (!s || !s.samples || typeof s.samples !== 'object') return 0; var n = 0, total = 0;
    Object.keys(s.samples).slice(0, SAMPLE.embedCount).forEach(function (id) {
      var e = s.samples[id], m = e && typeof e.data === 'string' && DATA_URI.exec(e.data);
      if (!/^[a-z0-9_]{1,20}$/.test(id) || !m) return;
      var bytes = Math.floor(m[3].length * 3 / 4); total += bytes;
      if (bytes > SAMPLE.embed || total > SAMPLE.embedSong) return;
      var have = sampleCat[id]; if (have && !have.embedded) { n++; return; }          // the site's or this browser's copy
      if (have && have.data === e.data) { n++; return; }
      if (have && sbuf[id] && !sbuf[id].active) { if (sbuf[id].bytes) cacheBytes -= sbuf[id].bytes; delete sbuf[id]; }
      var c = addSample({id: id, name: e.name || id, category: 'song', credit: e.credit, load: function () { return b64bytes(m[3]); }});
      if (c) { c.embedded = true; c.data = e.data; c.local = false; INSTRUMENTS['smp_' + id].local = false; INSTRUMENTS['smp_' + id].embedded = true; n++; }
    });
    return n;
  }
  function sampleBytes(id) {   // a sample's encoded bytes and type: for embedding in a song
    syncSamples(); var c = sampleCat[id]; if (!c) return Promise.reject(new Error('No such sample.'));
    if (c.load) return Promise.resolve().then(c.load).then(function (b) { var m = c.data && DATA_URI.exec(c.data);
      return {bytes: b, type: m ? 'audio/' + m[1] + (m[2] || '') : guessType(b)}; });
    var src = c.src.filter(function (x) { return canPlay(x.type); })[0] || c.src[0];
    return fetchBytes(src.src).then(function (b) { return {bytes: b, type: src.type.replace(/\s+/g, '')}; });
  }
  function guessType(b) {
    var h = new Uint8Array(b.slice(0, 40)), t = String.fromCharCode.apply(null, h);
    return /^OggS/.test(t) ? (/OpusHead/.test(t) ? 'audio/ogg;codecs=opus' : 'audio/ogg') : h[0] === 0x1a && h[1] === 0x45 ? 'audio/webm;codecs=opus'
      : /^RIFF/.test(t) ? 'audio/wav' : /ftyp/.test(t) ? 'audio/mp4' : 'audio/mpeg';
  }
  function sampleDataUri(id) { return sampleBytes(id).then(function (r) {
    if (r.bytes.byteLength > SAMPLE.embed) throw new Error('It is ' + Math.round(r.bytes.byteLength / 1024) + ' KB; a sample kept in a song can be ' + (SAMPLE.embed >> 10) + ' KB.');
    return 'data:' + r.type + ';base64,' + bytesB64(r.bytes); }); }
  // play one sample now, on its own (the tracker's preview); resolves when it starts
  function previewSample(id, vol) {
    audio(); var go = function () {
      var e = sbuf[id]; if (!e || e.state !== 'ready') return false;
      var src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = e.buffer; g.gain.value = (vol == null ? 0.6 : vol) * 0.9;
      src.connect(g); g.connect(ctx.destination); src.start(); src.onended = function () { try { src.disconnect(); g.disconnect(); } catch (x) {} }; return true;
    };
    return (ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()).then(function () {
      if (go()) return true; requestSample(id);
      return new Promise(function (ok, no) {
        var tries = 0, t = window.setInterval(function () { var e = sbuf[id];
          if (e && e.state === 'ready') { window.clearInterval(t); ok(go()); }
          else if ((e && e.state === 'failed') || ++tries > 100) { window.clearInterval(t); no(new Error(e && e.err || 'The sample did not load.')); } }, 50);
      });
    });
  }
  var SAMPLE_PATH = /^\/assets\/samples\/[a-z0-9_.-]+\.(opus|ogg|webm|mp3|m4a|wav)$/;   // bundled samples: this site's own folder only
  var sampleCat = {}, sbuf = {}, voicesNow = [], fetchQ = [], fetching = 0, cacheBytes = 0, sampleFns = [], seenManifest = null;
  function sampleNote(id, state, msg) { sampleFns.forEach(function (fn) { try { fn(id, state, msg || ''); } catch (e) {} }); }
  function addSample(e) {
    if (!e || !/^[a-z0-9_]{1,20}$/.test(e.id || '')) return null;
    var src = (Array.isArray(e.src) ? e.src : []).filter(function (s) { return s && typeof s.src === 'string' && SAMPLE_PATH.test(s.src); }).slice(0, 4);
    if (!src.length && typeof e.load !== 'function') return null;
    var name = String(e.name || e.id).replace(/[<>&"]/g, '').slice(0, 40), clean = function (x, n) { return String(x || '').replace(/[<>"]/g, '').slice(0, n); };
    sampleCat[e.id] = {id: e.id, name: name, category: String(e.category || 'samples').slice(0, 20), src: src, load: e.load || null, local: !!e.load,
      credit: clean(e.credit, 200), license: clean(e.license, 40), url: /^https:\/\/[\w.\/%:()-]+$/.test(e.url || '') ? e.url : '', duration: +e.duration || 0};
    INSTRUMENTS['smp_' + e.id] = {label: name, sample: e.id, category: sampleCat[e.id].category, local: !!e.load, credit: sampleCat[e.id].credit,
      play: function (t, v) { playSample(e.id, t, v); }};
    return sampleCat[e.id];
  }
  function syncSamples() {    // the bundled manifest may load after the engine: pick it up whenever it appears
    loadLocalSamples();
    var m = window.FridgeMusicSamples; if (m === seenManifest || !Array.isArray(m)) return; seenManifest = m; m.forEach(addSample);
  }
  function canPlay(type) { try { return !type || !!document.createElement('audio').canPlayType(type); } catch (e) { return true; } }
  function decode(buf) {      // promise or callback decodeAudioData (older Safari)
    return new Promise(function (ok, no) { var p = ctx.decodeAudioData(buf, ok, no); if (p && p.then) p.then(ok, no); });
  }
  function checkSample(buf, maxBytes) { // the one gate every sample passes: size, decodes, length, memory
    var cap = maxBytes || SAMPLE.encoded;   // a file about to be compressed (an import) may start bigger
    if (!buf || !buf.byteLength) return Promise.reject(new Error('The file is empty.'));
    if (buf.byteLength > cap) return Promise.reject(new Error('The file is over ' + (cap >> 10) + ' KB.'));
    audio();
    return decode(buf.slice(0)).then(function (b) {
      if (!b || !b.length || !b.duration) throw new Error('No sound in that file.');
      if (b.duration > SAMPLE.seconds + SAMPLE.slack) throw new Error('It is ' + b.duration.toFixed(2) + ' s long; samples can be ' + SAMPLE.seconds + ' s at most.');
      var bytes = b.length * b.numberOfChannels * 4;
      if (bytes > SAMPLE.decoded) throw new Error('It decodes too large (' + (bytes / 1048576).toFixed(1) + ' MB).');
      return b;
    }, function (e) { throw new Error(e && /over|empty|long|large/.test(e.message) ? e.message : 'This browser cannot decode that file (corrupt or an unsupported format).'); });
  }
  function fetchBytes(url) {
    var ac = window.AbortController ? new AbortController() : null, tm = ac && window.setTimeout(function () { ac.abort(); }, SAMPLE.timeout);
    return fetch(url, {credentials: 'same-origin', signal: ac && ac.signal}).then(function (r) {
      if (!r.ok) throw new Error('Not found (' + r.status + ').');
      if (r.redirected || /^text\//.test(r.headers.get('content-type') || '')) throw new Error('Not found (the site answered with a page, not audio).');
      var n = +r.headers.get('content-length'); if (n > SAMPLE.encoded) throw new Error('The file is over ' + (SAMPLE.encoded >> 10) + ' KB.');
      return r.arrayBuffer();
    }).then(function (b) { if (tm) window.clearTimeout(tm); return b; }, function (e) { if (tm) window.clearTimeout(tm); throw e; });
  }
  function requestSample(id) {   // ask for a sample; never waits, never repeats a request in flight
    syncSamples(); var c = sampleCat[id], e = sbuf[id];
    if (!c || !ctx) return;
    if (e && (e.state === 'ready' || e.state === 'loading' || e.state === 'queued')) return;
    if (e && e.state === 'failed' && (e.tries >= SAMPLE.tries || Date.now() < e.retryAt)) return;
    sbuf[id] = {state: 'queued', tries: e ? e.tries : 0, active: 0, used: 0}; fetchQ.push(id); pumpSamples();
  }
  function pumpSamples() {
    while (fetching < SAMPLE.fetches && fetchQ.length) loadSample(fetchQ.shift());
  }
  function loadSample(id) {
    var c = sampleCat[id], e = sbuf[id]; if (!c || !e) return; e.state = 'loading'; fetching++;
    var srcs = c.load ? [null] : c.src.filter(function (s) { return canPlay(s.type); });
    if (!srcs.length) srcs = c.src.slice();                    // canPlayType is a hint: still try them all
    var attempt = function (i, lastErr) {
      if (i >= srcs.length) return Promise.reject(lastErr || new Error('No playable source.'));
      var get = c.load ? Promise.resolve().then(c.load) : fetchBytes(srcs[i].src);
      return get.then(checkSample).catch(function (err) { return attempt(i + 1, err); });
    };
    attempt(0).then(function (b) {
      var bytes = b.length * b.numberOfChannels * 4; evictSamples(bytes);
      if (cacheBytes + bytes > SAMPLE.cache) throw new Error('The sample memory is full; it will try again later.');
      e.state = 'ready'; e.buffer = b; e.bytes = bytes; e.used = ctx.currentTime; cacheBytes += bytes; sampleNote(id, 'ready');
    }).catch(function (err) {
      e.state = 'failed'; e.tries++; e.retryAt = Date.now() + SAMPLE.retryMs * e.tries; e.err = String(err && err.message || err);
      sampleNote(id, 'failed', e.err);
    }).then(function () { fetching--; pumpSamples(); });
  }
  function evictSamples(need) {  // least recently played first; never a sample that is sounding or in the song playing
    if (cacheBytes + need <= SAMPLE.cache) return;
    var inSong = song && song.parts ? song.parts : {};
    Object.keys(sbuf).filter(function (id) { var e = sbuf[id]; return e.state === 'ready' && !e.active && !inSong['smp_' + id]; })
      .sort(function (a, b) { return sbuf[a].used - sbuf[b].used; }).some(function (id) {
        cacheBytes -= sbuf[id].bytes; delete sbuf[id]; sampleNote(id, 'evicted'); return cacheBytes + need <= SAMPLE.cache;
      });
  }
  function releaseVoice(vo, at) {  // a short fade, not a click
    var i = voicesNow.indexOf(vo); if (i >= 0) voicesNow.splice(i, 1);
    try { vo.g.gain.cancelScheduledValues(at); vo.g.gain.setValueAtTime(vo.g.gain.value, at); vo.g.gain.setTargetAtTime(0, at, 0.006); vo.src.stop(at + 0.04); } catch (e) {}
    (vo.extra || []).forEach(function (x) { try { x.stop(at + 0.04); } catch (e) {} });
  }
  function playSample(id, t, v) {
    var e = sbuf[id];
    if (!e || e.state !== 'ready') { requestSample(id); return; }   // not ready: skip this hit, the song goes on
    var at = Math.max(t, ctx.currentTime); e.used = at;
    var mine = voicesNow.filter(function (x) { return x.id === id; });
    if (mine.length >= SAMPLE.perSample) releaseVoice(mine[0], at);
    if (voicesNow.length >= SAMPLE.voices) releaseVoice(voicesNow[0], at);
    var src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = e.buffer; g.gain.value = 0.4 * v;   // samples are full-scale files: sit them with the synth voices
    src.connect(g); g.connect(out()); src.start(at);
    var vo = {id: id, src: src, g: g}; voicesNow.push(vo); e.active++;
    var last = glitchAmt ? glitchEcho(vo, e.buffer, at, glitchAmt) : src;            // song.glitch: still one voice
    last.onended = function () { var i = voicesNow.indexOf(vo); if (i >= 0) voicesNow.splice(i, 1); e.active = Math.max(0, e.active - 1); try { src.disconnect(); g.disconnect(); } catch (x) {} };
  }
  // A glitch echo (song.glitch[part], 0-1): after the hit, a few echoes on the dotted-eighth grid, each a short slice of
  // the sample stuttered two to four times (thirty-second notes), each lower and darker than the last - a deep, broken
  // tail made from the sample itself. All its pieces belong to the hit's voice; returns the last piece to end.
  function glitchEcho(vo, buf, at, amt) {
    var reps = 2 + Math.round(amt * 3), gap = stepDur * 3, sl = Math.min(0.11, buf.duration / 3), lp = ctx.createBiquadFilter(), last = vo.src, end = at + buf.duration;
    lp.type = 'lowpass'; lp.frequency.value = 3200; lp.connect(vo.g); vo.extra = [];
    for (var k = 1; k <= reps; k++) {
      var off = Math.min(buf.duration - sl, (k * 0.37 % 1) * buf.duration * 0.7), rate = Math.max(0.42, 1 - 0.16 * k * (0.6 + amt * 0.5)), n = k === reps ? 4 : 2 + (k % 2);
      for (var j = 0; j < n; j++) {
        var s = ctx.createBufferSource(), sg = ctx.createGain(), t = at + k * gap + j * stepDur / 2, len = Math.min(sl, stepDur / 2) / rate;
        s.buffer = buf; s.playbackRate.value = rate; sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(Math.pow(0.62, k) * (1 - j * 0.12), t + 0.004);
        sg.gain.setValueAtTime(Math.pow(0.62, k) * (1 - j * 0.12), t + len * 0.8); sg.gain.exponentialRampToValueAtTime(0.0001, t + len);
        s.connect(sg); sg.connect(lp); s.start(t, off, len * rate + 0.01); s.stop(t + len + 0.02); vo.extra.push(s);
        if (t + len > end) { end = t + len; last = s; }
      }
    }
    lp.frequency.setValueAtTime(3200, at); lp.frequency.exponentialRampToValueAtTime(700, at + reps * gap + stepDur * 2);
    return last;
  }
  function prefetchSongSamples(s) {
    if (!s || !s.parts) return; syncSamples(); songSamples(s); if (!ctx) return;
    Object.keys(s.parts).forEach(function (k) { if (/^smp_/.test(k) && INSTRUMENTS[k]) requestSample(INSTRUMENTS[k].sample); });
    bakeSong(s);
  }
  function stopVoices(at) { voicesNow.slice().forEach(function (vo) { releaseVoice(vo, at); }); }
  // samples saved in this browser (the music page's sample import): listed at once, their bytes read only when played
  function idb() {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) { no(new Error('No IndexedDB')); return; }
      var r = indexedDB.open('fridge-music', 1);   // 'samples': name and length (listed); 'audio': the bytes (read when played)
      r.onupgradeneeded = function () { r.result.createObjectStore('samples', {keyPath: 'id'}); r.result.createObjectStore('audio', {keyPath: 'id'}); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function localLoader(id) {
    return function () { return idb().then(function (db) { return new Promise(function (ok, no) {
      var q = db.transaction('audio').objectStore('audio').get(id);
      q.onsuccess = function () { if (q.result && q.result.bytes) ok(q.result.bytes); else no(new Error('That sample is not on this browser.')); };
      q.onerror = function () { no(q.error); };
    }); }); };
  }
  var localReady = null;
  function loadLocalSamples() {   // once, on first use of samples - not on every page load
    return localReady || (localReady = idb().then(function (db) { return new Promise(function (ok) {
      var q = db.transaction('samples').objectStore('samples').getAll();
      q.onsuccess = function () {
        (q.result || []).forEach(function (r) { addSample({id: r.id, name: r.name, category: 'yours', load: localLoader(r.id)}); });
        if ((q.result || []).length) sampleNote('*', 'catalog');   // the list grew: menus can redraw
        ok();
      };
      q.onerror = function () { ok(); };
    }); }).catch(function () {}));
  }
  // the music page's import: check a file, keep it in this browser, add it as an instrument
  function importSample(name, bytes) {
    return checkSample(bytes).then(function (b) {
      var id = 'u' + Math.random().toString(36).slice(2, 9).replace(/[^a-z0-9]/g, '0');
      return idb().then(function (db) { return new Promise(function (ok, no) {
        var tx = db.transaction(['samples', 'audio'], 'readwrite');
        tx.objectStore('samples').put({id: id, name: String(name).slice(0, 40), duration: b.duration, size: bytes.byteLength, added: Date.now()});
        tx.objectStore('audio').put({id: id, bytes: bytes});
        tx.oncomplete = function () { ok(); }; tx.onerror = function () { no(tx.error || new Error('This browser would not store it.')); };
      }); }).then(function () {
        addSample({id: id, name: name, category: 'yours', load: localLoader(id)});
        return {id: id, instrument: 'smp_' + id, duration: b.duration};
      });
    });
  }

  var Engine = {
    get songs() { return allSongs(); }, builtIn: BUILT_IN, get instruments() { syncSamples(); return INSTRUMENTS; }, scales: SCALES, customKey: SONGS_KEY,
    songById: songById, noteName: noteName, genres: GENRES, familyOf: familyOf, shelved: shelved, shortTitle: shortTitle, barsOf: barsOf, keyOf: keyOf, lfoOf: lfoOf, movementsOf: movementsOf, playable: playable, repeatOf: repeatOf,
    get played() { return played; },
    get level() { return intensity; },
    setLevel: function (x) { intensity = Math.max(0, Math.min(1.5, +x || 0)); if (ctx) bedLevel(); },
    get playing() { return !!timer; }, get song() { return song; },
    /** Where the music is: the movement, the step in it and the tempo (for the player's quick resume), or null. */
    get position() { return song && timer ? {at: song.__index || 0, step: step % (16 * barsOf(song)), bpm: song.bpm || 100} : null; },
    start: function (s, at, from) {                   // at: which movement of a song in movements (default the first);
                                                      // from: a step to start at (rounded down to its bar)
      if (!AC) return Promise.reject(new Error('No Web Audio here'));
      audio(); Engine.stop(true);
      s = playable(s, at);
      song = s; step = from > 0 ? (Math.floor(from / 16) * 16) % (16 * barsOf(s)) : 0; played = 0; rand = rng(s.seed || 1); groove = grooveOf(s); grand = rng(((s.seed || 1) * 104729) >>> 0); nextAt = ctx.currentTime + 0.08; bedOff(); bedOn(s);
      prefetchSongSamples(s); prefetchSongSamples(nextOf(s));
      return (ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()).then(function () {
        master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
        master.gain.linearRampToValueAtTime(level(), ctx.currentTime + 0.6);
        bedLevel(); timer = window.setInterval(schedule, 25); schedule();
      });
    },
    stop: function (quick) {
      if (!timer) return; window.clearInterval(timer); timer = 0; bedOff();
      if (ctx) stopVoices(ctx.currentTime + (quick ? 0.08 : 0.5));
      if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + (quick ? 0.08 : 0.5)); }
    },
    setVolume: function (v, m) { vol = Math.max(0, Math.min(1, v)); muted = !!m; if (ctx && timer) master.gain.linearRampToValueAtTime(level(), ctx.currentTime + 0.12); },
    onStep: function (fn) { stepFns.push(fn); },
    onSong: function (fn) { songFns.push(fn); },   // a linked song took over: fn(song)
    resolve: null,                                  // optional: function (id) -> the song object to play for `next`
    get running() { return !!(ctx && ctx.state === 'running'); },
    // samples: the catalog, loading on demand, the import check, and counts for tests and the music page
    samples: function () { syncSamples(); return Object.keys(sampleCat).map(function (id) { var c = sampleCat[id], e = sbuf[id];
      return {id: id, name: c.name, category: c.category, local: c.local, embedded: !!c.embedded, credit: c.credit, license: c.license, url: c.url,
        duration: e && e.buffer ? e.buffer.duration : c.duration, state: e ? e.state : 'idle', error: e && e.err || ''}; }); },
    songSamples: songSamples, sampleDataUri: sampleDataUri, previewSample: previewSample,
    loadSample: function (id) { audio(); requestSample(id); }, onSample: function (fn) { sampleFns.push(fn); },
    prefetch: function (s) { songSamples(s); if (!AC) return; audio(); prefetchSongSamples(s); },   // load a song's samples before it plays
    importSample: importSample, checkSample: checkSample, sampleLimits: SAMPLE, localSamples: function () { localReady = null; return loadLocalSamples(); },
    sampleStats: function () { return {voices: voicesNow.length, cacheBytes: cacheBytes, fetching: fetching, queued: fetchQ.length, baking: bakeQ.length + (baking ? 1 : 0), baked: bakeOrder.length, bakedBytes: bakeBytes,
      loaded: Object.keys(sbuf).filter(function (id) { return sbuf[id].state === 'ready'; }).length}; }
  };
  window.FridgeMusic = Engine;
  if (ENGINE_ONLY) return;

  // ---- the player: a small button that opens on hover ---------------------------------------------------------
  function load() {
    var s = {playing: AUTOSTART, muted: false, vol: 0.4, track: BUILT_IN[0].id};
    try { var j = JSON.parse(localStorage.getItem(KEY) || '{}'); if (typeof j.playing === 'boolean') s.playing = j.playing; if (typeof j.muted === 'boolean') s.muted = j.muted; if (typeof j.vol === 'number') s.vol = Math.max(0, Math.min(1, j.vol)); if (typeof j.track === 'string') s.track = j.track; } catch (e) {}
    return s;
  }
  var state = load(), wanted = state.playing;
  function save() { try { localStorage.setItem(KEY, JSON.stringify({playing: Engine.playing || wanted, muted: state.muted, vol: state.vol, track: state.track})); } catch (e) {} }
  vol = state.vol; muted = state.muted;

  function playerSongs() { return allSongs().filter(function (s) { return s.player !== false && !shelved(s); }); }   // player: false = music page only
  var R = '#fridge-music';
  var css = R + '{all:initial;position:fixed;right:14px;bottom:14px;z-index:2147483000;display:flex;align-items:center;gap:5px;box-sizing:border-box;' +
    'height:40px;padding:4px;border-radius:999px;background:rgba(23,27,34,.86);border:1px solid rgba(255,255,255,.14);box-shadow:0 6px 18px rgba(0,0,0,.35);' +
    'font:12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Ubuntu,sans-serif;color:#e8edf1;transition:padding .2s}' +
    R + ' *{box-sizing:border-box}' +
    R + ' button{all:unset;box-sizing:border-box;display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%;cursor:pointer;color:#e8edf1;font-family:inherit;font-size:14px;line-height:1;text-align:center}' +
    R + ' button:hover{background:rgba(255,255,255,.12)}' + R + ' button:focus-visible,' + R + ' select:focus-visible{outline:2px solid #2bb59c;outline-offset:1px}' +
    R + ' .fm-dot{width:32px;height:32px;background:#2bb59c;color:#fff}' + R + '.fm-on .fm-dot{background:#1e8f7a}' +
    R + ' .fm-more{display:none;align-items:center;gap:4px}' + R + '.fm-open .fm-more{display:flex}' +
    R + ' select.fm-song{all:unset;box-sizing:border-box;height:28px;max-width:150px;padding:0 22px 0 9px;border-radius:14px;background:rgba(255,255,255,.08) url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2710%27 height=%276%27%3E%3Cpath d=%27M0 0l5 6 5-6z%27 fill=%27%23aab4be%27/%3E%3C/svg%3E") no-repeat right 8px center;color:#e8edf1;font-family:inherit;font-weight:600;font-size:12px;line-height:28px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    R + ' select.fm-song option{color:#16181d}' +
    R + ' .fm-spk{position:relative}' +
    R + ' .fm-volbox{display:none;position:absolute;bottom:36px;left:50%;transform:translateX(-50%);width:34px;height:118px;padding:8px 0;border-radius:17px;background:rgba(23,27,34,.92);border:1px solid rgba(255,255,255,.14)}' +
    R + ' .fm-spk:hover .fm-volbox,' + R + ' .fm-spk:focus-within .fm-volbox{display:block}' +
    R + ' input.fm-vol{all:revert;-webkit-appearance:slider-vertical;appearance:slider-vertical;writing-mode:vertical-lr;direction:rtl;width:18px;height:100px;margin:0 auto;display:block;accent-color:#2bb59c}' +
    R + ' .fm-eq{display:inline-flex;align-items:flex-end;gap:2px;height:12px}' + R + ' .fm-eq i{display:block;width:3px;height:12px;border-radius:1px;background:#fff;transform:scaleY(.33);transform-origin:50% 100%}' +
    R + '.fm-on .fm-eq i{animation:fm-eq 1.2s ease-in-out infinite}' + R + ' .fm-eq i:nth-child(2){animation-delay:-.4s}' + R + ' .fm-eq i:nth-child(3){animation-delay:-.8s}' +
    '@keyframes fm-eq{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}@media (prefers-reduced-motion:reduce){' + R + ' .fm-eq i{animation:none!important;transform:scaleY(.66)}}' +
    R + ' .fm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}@media print{' + R + '{display:none}}';

  var box = document.createElement('div');
  box.id = 'fridge-music'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Background music');
  box.innerHTML =
    '<button type="button" class="fm-dot fm-play" aria-pressed="false" title="Music"><span class="fm-eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="fm-sr">Play background music</span></button>' +
    '<span class="fm-more"><select class="fm-song" aria-label="Song"></select>' +
    '<button type="button" class="fm-next" title="Next song in this genre" aria-label="Next song in this genre">⏭</button>' +
    '<span class="fm-spk"><button type="button" class="fm-mute" aria-pressed="false" title="Mute - hover for volume">🔉</button>' +
    '<span class="fm-volbox"><input type="range" class="fm-vol" min="0" max="100" step="5" aria-label="Volume" orient="vertical"></span></span></span>' +
    '<span class="fm-sr fm-live" role="status" aria-live="polite"></span>';
  var play = box.querySelector('.fm-play'), select = box.querySelector('.fm-song'), next = box.querySelector('.fm-next');
  var mute = box.querySelector('.fm-mute'), volIn = box.querySelector('.fm-vol'), live = box.querySelector('.fm-live');
  volIn.value = Math.round(state.vol * 100);

  // the list in sections, one per genre family (City, Electronic, Ambient...), short titles; ⏭ stays in the section
  function groups() {
    var out = [], at = {};
    playerSongs().forEach(function (s) { var f = familyOf(s); if (!at[f.id]) { at[f.id] = {f: f, songs: []}; out.push(at[f.id]); } at[f.id].songs.push(s); });
    var order = GENRES.map(function (f) { return f.id; }).concat(['other', 'yours']);
    return out.sort(function (a, b) { return order.indexOf(a.f.id) - order.indexOf(b.f.id); });
  }
  function fillSongs() {
    var esc = function (x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
    select.innerHTML = groups().map(function (g) { return '<optgroup label="' + esc(g.f.name) + '">' + g.songs.map(function (s) {
      return '<option value="' + esc(s.id) + '" title="' + esc(s.title + (s.genre ? ' · ' + s.genre : '')) + '">' + esc(shortTitle(s)) + '</option>'; }).join('') + '</optgroup>'; }).join('');
    if (!playerSongs().some(function (s) { return s.id === state.track; })) state.track = BUILT_IN[0].id;
    select.value = state.track;
  }
  function render() {
    var on = Engine.playing, s = songById(state.track);
    box.classList.toggle('fm-on', on && !state.muted);
    play.setAttribute('aria-pressed', String(on || wanted));
    play.title = (on ? 'Pause' : wanted ? 'Tap anywhere to start' : 'Play') + ' · ' + shortTitle(s) + (s.genre ? ' · ' + s.genre : '');
    play.querySelector('.fm-sr').textContent = on ? 'Pause background music' : wanted ? 'Start background music' : 'Play background music';
    mute.setAttribute('aria-pressed', String(state.muted));
    mute.textContent = state.muted || state.vol === 0 ? '🔇' : '🔉';
    live.textContent = s.title;
    msSync();
  }
  // Quick resume (owner 2026-12-23: music should not break going page to page): leaving a page while it plays leaves a
  // short-lived cookie (song, movement, step, tempo, time); the next page with a player picks it up when it loads and
  // starts at the bar the music would have reached, instead of the top of the song.
  var RESUME = 'fridge_music_resume';
  function saveResume() {
    var p = Engine.position; if (!p) return;
    try { document.cookie = RESUME + '=' + encodeURIComponent([state.track, p.at, p.step, p.bpm, Date.now()].join('|')) + '; path=/; max-age=120; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) {}
  }
  var resumeAt = (function () {
    try {
      var m = document.cookie.match(new RegExp('(?:^|;\\s*)' + RESUME + '=([^;]*)')); if (!m) return null;
      document.cookie = RESUME + '=; path=/; max-age=0; SameSite=Lax';
      var a = decodeURIComponent(m[1]).split('|'), age = (Date.now() - (+a[4] || 0)) / 1000;
      if (!(age >= 0 && age < 120)) return null;
      return {id: a[0], at: +a[1] || 0, step: Math.ceil(((+a[2] || 0) + age * (+a[3] || 100) / 15) / 16) * 16};   // bpm/15 = steps a second
    } catch (e) { return null; }
  }());
  function start() { var s = songById(state.track), r = resumeAt && resumeAt.id === state.track ? resumeAt : null; resumeAt = null; Engine.setVolume(state.vol, state.muted); return Engine.start(s, r ? r.at : 0, r ? r.step : 0).then(function () { wanted = false; disarm(); save(); render(); if (chan) chan.postMessage('playing'); }, function () {}); }
  function stop() { wanted = false; disarm(); Engine.stop(); save(); render(); }
  // ⏭ and the browser's previous/next: the next (or last) song in the same genre family, playing on if it was playing
  function skip(by) {
    var cur = songById(state.track), f = familyOf(cur), all = playerSongs().filter(function (s) { return familyOf(s) === f; });
    if (!all.length) all = playerSongs();
    var i = all.findIndex(function (s) { return s.id === state.track; });
    state.track = all[(i + by + all.length) % all.length].id; select.value = state.track; save(); if (Engine.playing || wanted) start(); render();
  }
  // Media Session: the browser's own media controls (Frown's now-playing control, keyboard media keys, a phone's lock
  // screen) can play, pause and skip. The music is Web Audio, so there is no <audio> element for them to find instead.
  var ms = navigator.mediaSession;
  function msSync() {
    if (!ms) return;
    try {
      var s = songById(state.track);
      if (window.MediaMetadata) ms.metadata = new MediaMetadata({title: shortTitle(s), artist: s.artist || 'fridge.run', album: familyOf(s).name + ' · fridge.run music'});
      ms.playbackState = Engine.playing ? 'playing' : 'paused';
    } catch (e) {}
  }
  if (ms) [['play', function () { if (!Engine.playing) start(); }], ['pause', function () { if (Engine.playing) stop(); }],
    ['nexttrack', function () { skip(1); }], ['previoustrack', function () { skip(-1); }]].forEach(function (h) { try { ms.setActionHandler(h[0], h[1]); } catch (e) {} });

  // waiting to resume after a page change (wanted, not yet audible): pressing play is the gesture that starts it
  play.addEventListener('click', function () { if (Engine.playing) stop(); else start(); });
  select.addEventListener('change', function () { state.track = select.value; save(); if (Engine.playing) start(); render(); });
  next.addEventListener('click', function () { skip(1); });
  mute.addEventListener('click', function () { state.muted = !state.muted; Engine.setVolume(state.vol, state.muted); save(); render(); });
  volIn.addEventListener('input', function () { state.vol = volIn.value / 100; if (state.vol > 0) state.muted = false; Engine.setVolume(state.vol, state.muted); save(); render(); });

  // small while you browse: opens on hover or focus, closes a moment after you leave
  var closeT = 0;
  function open() { window.clearTimeout(closeT); box.classList.add('fm-open'); }
  function closeSoon() { window.clearTimeout(closeT); closeT = window.setTimeout(function () { if (!box.contains(document.activeElement)) box.classList.remove('fm-open'); }, 1200); }
  box.addEventListener('pointerenter', open); box.addEventListener('pointerleave', closeSoon);
  box.addEventListener('focusin', open); box.addEventListener('focusout', closeSoon);
  play.addEventListener('touchstart', open, {passive: true});

  // "on" but the browser wants a gesture first: the first tap, click or key anywhere starts it
  function disarm() { document.removeEventListener('pointerdown', onFirst, true); document.removeEventListener('keydown', onFirst, true); }
  function onFirst(e) { if (box.contains(e.target)) return; disarm(); if (wanted && !Engine.playing) start(); }
  function arm() { disarm(); if (wanted) { document.addEventListener('pointerdown', onFirst, true); document.addEventListener('keydown', onFirst, true); } }

  var chan = null;
  try { chan = new BroadcastChannel('fridge-music'); chan.onmessage = function (m) { if (m.data === 'playing' && Engine.playing) { Engine.stop(true); wanted = false; save(); render(); } }; } catch (e) {}
  window.addEventListener('pagehide', function () { if (Engine.playing) { wanted = true; save(); saveResume(); } });
  window.addEventListener('storage', function (e) { if (e.key === SONGS_KEY) fillSongs(); });
  // a page left open while the season changes: the list follows, and a song that went on the shelf gives way
  var shelfWas = onShelf();
  function shelfTurn() {
    if (onShelf() === shelfWas) return;
    shelfWas = !shelfWas; var gone = Engine.playing && !!shelved(songById(state.track));
    fillSongs(); save(); if (gone) start(); else render();
  }
  (function nextDay() { window.setTimeout(function () { shelfTurn(); nextDay(); }, 86400000 - (Date.now() - 18000000) % 86400000 + 50); }());
  document.addEventListener('visibilitychange', function () { if (!document.hidden) shelfTurn(); });

  function mount() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    document.body.appendChild(box);
    fillSongs(); render();
    if (!AC) { play.disabled = true; play.title = 'Music unavailable in this browser'; return; }
    if (wanted) { arm(); audio(); if (ctx.state === 'running') start(); }
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
}());
