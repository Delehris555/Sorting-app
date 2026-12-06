/* Song data for Santa's Helper (16-bit style hooks, synthesised by music.js).
   Only public-domain compositions: the Nutcracker Suite (Tchaikovsky) and traditional carols.

   FORMAT
     mel   melody. Space-separated notes: name + octave, optional ":beats" (default 1).
           e.g. "e4 g4:2 f#4:.5 bb3 r:1" (r = rest, # = sharp, b = flat, "|" is ignored)
     bass  one chord root per bar (or "c3:2" for a 2-beat chord); add "m" for a minor chord ("a2m").
           Played as a triangle bass (root/fifth) plus a soft broken-chord arpeggio (set arp:false to drop it).
     bpm, beats (beats per bar), duty (0.25 = thin/bright pulse, 0.5 = mellow square),
     perc (noise drums), transpose (semitones).
     group 'slow' = levels 2-4, 'fast' = level 5 and up (levels 8-9 draw from everything).
     unlockable:false = never handed out as an unlock (the finale song, Silent Night).
     (Level 1 plays a synthesised large bell, not a song; see music.js "bells".)

   MIDI
     Put a .mid file in /midis, add it to the table in tools/convert.ps1 under the song's id, run that script,
     and the song plays from the MIDI (midi-songs.js) instead of the mel/bass hook written here. The hook is
     only a fallback (and the entry still supplies the title, artist and level group).

   ACCURACY
     verified:true  = checked against the tune.
     verified:false = a hook written from memory. Fix the "mel" string (or send a MIDI file) if one sounds
                      wrong; nothing else needs to change.
*/
window.SantasSongs = [
  /* ============ slow group (levels 2-4) ============ */
  { id: 'silent', title: 'Silent Night', artist: 'Gruber (1818)', group: 'final', unlockable: false,
    bpm: 62, beats: 3, duty: 0.5, perc: false, verified: true,
    mel: 'g4:1.5 a4:.5 g4 | e4:3 | g4:1.5 a4:.5 g4 | e4:3 | d5:2 d5 | b4:3 | c5:2 c5 | g4:3 | ' +
         'a4:2 a4 | c5:1.5 b4:.5 a4 | g4:1.5 a4:.5 g4 | e4:3 | a4:2 a4 | c5:1.5 b4:.5 a4 | g4:1.5 a4:.5 g4 | e4:3 | ' +
         'd5:2 d5 | f5:1.5 d5:.5 b4 | c5:3 | e5:1.5 c5:.5 g4 | e4:1.5 g4:.5 f4 | d4:3 | c4:3',
    bass: 'c3 c3 c3 c3 g3 g3 c3 c3 f3 f3 c3 c3 f3 f3 c3 c3 g3 g3 c3 c3 c3 g3 c3' },

  { id: 'manger', title: 'Away in a Manger', artist: 'Traditional', group: 'slow',
    bpm: 70, beats: 3, pickup: 1, duty: 0.5, perc: false, verified: false,
    mel: 'g4 | c5:1.5 c5:.5 c5 | d5:1.5 c5:.5 b4 | c5:2 g4 | a4:1.5 a4:.5 a4 | e5:2 e5 | d5:1.5 c5:.5 b4 | c5:2 g4 | ' +
         'c5:1.5 c5:.5 c5 | d5:1.5 c5:.5 b4 | c5:2 g4 | f5:2 d5 | e5:1.5 d5:.5 c5 | d5:2 b4 | c5:3',
    bass: 'c3 c3 c3 f3 f3 c3 g3 c3 c3 g3 c3 d3m g3 c3' },

  { id: 'coventry', title: 'Coventry Carol', artist: 'Traditional', group: 'slow',
    bpm: 66, beats: 3, pickup: 1, duty: 0.5, perc: false, verified: false,
    mel: 'a4 | a4:1.5 g4:.5 a4 | b4:2 a4 | g4:1.5 f4:.5 e4 | a4:3 | a4:1.5 g4:.5 a4 | b4:2 c5 | b4:1.5 a4:.5 g#4 | a4:3',
    bass: 'a2m a2m a2m a2m e3 a2m e3 a2m' },

  { id: 'holynight', title: 'O Holy Night', artist: 'Adam (1847)', group: 'slow',
    bpm: 66, beats: 4, duty: 0.5, perc: false, verified: false,
    mel: 'e4 g4:1.5 g4:.5 g4 | e5:2 d5 c5 | c5:1.5 b4:.5 a4:2 | g4:3 r | ' +
         'e4 g4:1.5 g4:.5 g4 | e5:2 d5 c5 | c5:1.5 b4:.5 a4:2 | g4:4 | ' +
         'a4 a4:1.5 a4:.5 a4 | c5:2 b4 a4 | g4:2 g4 g4 | e5:4',
    bass: 'c3 c3 f3 c3 c3 c3 f3 c3 f3 f3 c3 c3' },

  { id: 'greensleeves', title: 'Greensleeves', artist: 'Traditional', group: 'slow',
    bpm: 92, beats: 3, pickup: 1, duty: 0.5, perc: false, verified: true,
    mel: 'a4 | c5:2 d5 | e5:1.5 f5:.5 e5 | d5:2 b4 | g4:1.5 a4:.5 b4 | c5:2 a4 | a4:1.5 g#4:.5 a4 | b4:2 g#4 | e4:2 a4 | ' +
         'c5:2 d5 | e5:1.5 f5:.5 e5 | d5:2 b4 | g4:1.5 a4:.5 b4 | c5:1.5 b4:.5 a4 | g#4:1.5 f#4:.5 g#4 | a4:3',
    bass: 'a2m a2m c3 g3 g3 a2m a2m e3 e3 a2m c3 g3 g3 a2m e3' },

  { id: 'firstnoel', title: 'The First Noel', artist: 'Traditional', group: 'slow',
    bpm: 84, beats: 3, duty: 0.5, perc: false, verified: false,
    mel: 'e5:.5 d5:.5 c5:.5 d5:.5 e5:.5 f5:.5 | g5:3 | a5:.5 g5:.5 f5:.5 e5:.5 d5:.5 c5:.5 | d5:2 e5 | ' +
         'f5:1.5 e5:.5 d5 | c5:2 e5 | g5:1.5 f5:.5 e5 | d5:3 | c5:3',
    bass: 'c3 c3 f3 g3 f3 c3 c3 g3 c3' },

  { id: 'sugarplum', title: 'Dance of the Sugar Plum Fairy', artist: 'Tchaikovsky (1892)', group: 'slow',
    bpm: 104, beats: 4, duty: 0.25, perc: false, verified: false,
    mel: 'r:2 g5:.5 r:.5 g5:.5 r:.5 | f#5:.5 r:.5 f#5:.5 r:.5 f5:.5 r:.5 f5:.5 r:.5 | e5:.5 r:.5 d#5:.5 r:.5 d5:.5 r:.5 c#5:.5 r:.5 | ' +
         'c5:.5 b4:.5 c5:.5 d5:.5 e5:2 | g5:.5 r:.5 g5:.5 r:.5 f#5:.5 r:.5 f#5:.5 r:.5 | f5:.5 r:.5 e5:.5 r:.5 d5:.5 r:.5 c5:.5 r:.5 | b4:4',
    bass: 'g3 d3 g3 c3 g3 d3 g3' },

  { id: 'arabian', title: 'Arabian Dance (Coffee)', artist: 'Tchaikovsky (1892)', group: 'slow',
    bpm: 78, beats: 4, duty: 0.5, perc: false, verified: false,
    mel: 'a4:2 b4 c5 | d5:2 c5 b4 | a4:2 g#4 a4 | e4:4 | a4:2 b4 c5 | d5:2 e5 f5 | e5:2 d5 c5 | b4:2 a4:2 | a4:4',
    bass: 'a2m a2m a2m a2m a2m d3m e3 a2m a2m' },

  { id: 'reeds', title: 'Dance of the Reed Flutes', artist: 'Tchaikovsky (1892)', group: 'slow',
    bpm: 120, beats: 4, duty: 0.5, perc: false, verified: false,
    mel: 'd5:.5 e5:.5 d5:.5 e5:.5 d5:.5 e5:.5 d5:.5 e5:.5 | d5:.5 e5:.5 d5:.5 e5:.5 f#5 a5 | ' +
         'g5:.5 a5:.5 g5:.5 a5:.5 g5:.5 a5:.5 g5:.5 a5:.5 | g5:.5 a5:.5 g5:.5 a5:.5 b5 d6 | d6:4',
    bass: 'd3 d3 g3 g3 d3' },

  { id: 'midnight', title: 'It Came Upon the Midnight Clear', artist: 'Willis (1850)', group: 'slow',
    bpm: 80, beats: 4, pickup: 1, duty: 0.5, perc: false, verified: false,
    mel: 'g4 | c5:1.5 d5:.5 e5 e5 | e5:1.5 d5:.5 c5 c5 | d5 e5 c5 a4 | g4:3 g4 | ' +
         'c5:1.5 d5:.5 e5 e5 | e5:1.5 d5:.5 c5 c5 | d5:1.5 c5:.5 b4 d5 | c5:3 r',
    bass: 'c3 c3 g3 c3 c3 g3 g3 c3' },

  { id: 'adeste', title: 'O Come, All Ye Faithful', artist: 'Traditional', group: 'slow',
    bpm: 92, beats: 4, duty: 0.5, perc: false, verified: true,
    mel: 'g4 g4 d4 g4 | a4 d4 d4:2 | b4 a4 b4 c5 | b4 g4 g4:2 | g4 a4 g4 f#4 | g4 g4 d4:2 | ' +
         'g4 g4 d4 g4 | a4 d4 d4:2 | b4 a4 b4 c5 | b4 g4 g4:2 | b4 a4 d4 a4 | g4:4',
    bass: 'g3 d3 g3 g3 g3 g3 g3 d3 g3 g3 d3 g3' },

  { id: 'twelvedays', title: 'The Twelve Days of Christmas', artist: 'Traditional', group: 'fast',
    bpm: 135, beats: 3, duty: 0.25, perc: false, verified: true,       // plays from midis/ (see midi-songs.js)
    mel: 'c5:.5 c5:.5 c5 f5:.5 f5:.5 f5 e5', bass: 'f3 c3' },

  { id: 'threekings', title: 'We Three Kings', artist: 'Hopkins (1857)', group: 'fast',
    bpm: 88, beats: 3, pickup: 1, duty: 0.5, perc: false, verified: false,
    mel: 'b3 | e4:1.5 d4:.5 b3 | e4:3 | e4:1.5 d4:.5 b3 | e4:3 | g4:1.5 g4:.5 a4 | g4:1.5 f#4:.5 e4 | g4:1.5 a4:.5 g4 | f#4:1.5 e4:.5 f#4 | e4:3',
    bass: 'e3m e3m e3m e3m e3m b2 e3m b2 e3m' },

  { id: 'holly', title: 'The Holly and the Ivy', artist: 'Traditional', group: 'slow',
    bpm: 100, beats: 4, pickup: 1, duty: 0.5, perc: false, verified: false,
    mel: 'g4 | c5:1.5 c5:.5 c5 c5 | b4 a4 g4 g4 | e5:1.5 d5:.5 c5 b4 | c5:3 g4 | ' +
         'c5:1.5 c5:.5 c5 c5 | b4 a4 g4 g4 | e5:1.5 d5:.5 c5 d5 | c5:3 r',
    bass: 'c3 c3 g3 c3 c3 g3 c3 c3' },

  /* ============ fast group (level 5 and up) ============ */
  { id: 'jingle', title: 'Jingle Bells', artist: 'Pierpont (1857)', group: 'fast',
    bpm: 128, beats: 4, duty: 0.25, perc: true, verified: true,
    mel: 'e4 e4 e4:2 | e4 e4 e4:2 | e4 g4 c4:1.5 d4:.5 | e4:4 | f4 f4 f4:1.5 f4:.5 | f4 e4 e4 e4:.5 e4:.5 | e4 d4 d4 e4 | d4:2 g4:2 | ' +
         'e4 e4 e4:2 | e4 e4 e4:2 | e4 g4 c4:1.5 d4:.5 | e4:4 | f4 f4 f4:1.5 f4:.5 | f4 e4 e4 e4:.5 e4:.5 | g4 g4 f4 d4 | c4:4',
    bass: 'c3 c3 c3 c3 f3 c3 g3 g3 c3 c3 c3 c3 f3 c3 g3 c3' },

  { id: 'overture', title: 'Miniature Overture', artist: 'Tchaikovsky (1892)', group: 'fast',
    bpm: 152, beats: 4, duty: 0.25, perc: true, verified: false,
    mel: 'd5:.5 f#5:.5 a5:.5 f#5:.5 d5:.5 f#5:.5 a5:1 | e5:.5 g5:.5 b5:.5 g5:.5 e5:.5 g5:.5 b5:1 | ' +
         'a5:.5 g5:.5 f#5:.5 e5:.5 d5:.5 e5:.5 f#5:.5 e5:.5 | d5:2 r:1 a4:.5 b4:.5',
    bass: 'd3 e3m a3 d3' },

  { id: 'march', title: 'March (Nutcracker)', artist: 'Tchaikovsky (1892)', group: 'fast',
    bpm: 124, beats: 4, duty: 0.25, perc: true, verified: false,
    mel: 'a4:.5 a4:.5 a4:.5 a4:.5 e5:2 | f#5:.5 f#5:.5 f#5:.5 f#5:.5 c#5:2 | d5:.5 c#5:.5 b4:.5 a4:.5 b4:.5 c#5:.5 d5:1 | e5:2 a4:2',
    bass: 'a2 f#3m b2m e3' },

  { id: 'trepak', title: 'Trepak (Russian Dance)', artist: 'Tchaikovsky (1892)', group: 'fast',
    bpm: 170, beats: 2, duty: 0.25, perc: true, verified: false,
    mel: 'g4:.5 g4:.5 b4:.5 d5:.5 | g5:1 d5:.5 b4:.5 | a4:.5 a4:.5 c5:.5 e5:.5 | a5:1 e5:.5 c5:.5 | ' +
         'b4:.5 d5:.5 g5:.5 d5:.5 | e5:.5 g5:.5 c6:.5 g5:.5 | d5:1 b4:1 | g4:2',
    bass: 'g3 g3 a3m a3m g3 c3 d3 g3' },

  { id: 'tea', title: 'Tea (Chinese Dance)', artist: 'Tchaikovsky (1892)', group: 'fast',
    bpm: 150, beats: 4, duty: 0.25, perc: false, verified: false,
    mel: 'e5:.5 r:.5 b4:.5 r:.5 e5:.5 r:.5 b4:.5 r:.5 | e5:.5 f#5:.5 g5:.5 f#5:.5 e5:2 | ' +
         'b5:.5 r:.5 g5:.5 r:.5 b5:.5 r:.5 g5:.5 r:.5 | a5:.5 g5:.5 f#5:.5 e5:.5 e5:2',
    bass: 'e3m e3m e3m b2' },

  { id: 'waltz', title: 'Waltz of the Flowers', artist: 'Tchaikovsky (1892)', group: 'fast',
    bpm: 150, beats: 3, duty: 0.5, perc: false, verified: false,
    mel: 'd5:2 e5 | f#5:2 g5 | a5:3 | a5:2 b5 | a5:2 g5 | f#5:3 | e5:2 f#5 | g5:2 f#5 | e5:2 d5 | d5:3',
    bass: 'd3 d3 d3 d3 g3 d3 a3 a3 g3 d3' },

  { id: 'deckhalls', title: 'Deck the Halls', artist: 'Welsh traditional', group: 'fast',
    bpm: 130, beats: 4, duty: 0.25, perc: true, verified: true,
    mel: 'g5:1.5 f5:.5 e5 c5 | d5 e5 f5 d5 | e5:1.5 d5:.5 c5 b4 | c5:3 r | ' +
         'g5:1.5 f5:.5 e5 c5 | d5 e5 f5 d5 | e5:1.5 d5:.5 c5 b4 | c5:3 r | ' +
         'd5:1.5 e5:.5 f5 d5 | e5:1.5 f5:.5 g5 d5 | e5:1.5 f5:.5 g5:.5 a5:.5 b5:1 | c6:3 r',
    bass: 'c3 g3 c3 c3 c3 g3 c3 c3 g3 c3 c3 c3' },

  { id: 'wewish', title: 'We Wish You a Merry Christmas', artist: 'Traditional', group: 'fast',
    bpm: 132, beats: 3, pickup: 1, duty: 0.25, perc: true, verified: true,
    mel: 'd4 | g4 g4:.5 a4:.5 g4:.5 f#4:.5 | e4 e4 e4 | a4 a4:.5 b4:.5 a4:.5 g4:.5 | f#4 d4 d4 | ' +
         'b4 b4:.5 c5:.5 b4:.5 a4:.5 | g4 e4 d4:.5 d4:.5 | e4 a4 f#4 | g4:3',
    bass: 'g3 c3 g3 d3 g3 e3m d3 g3' },

  { id: 'joy', title: 'Joy to the World', artist: 'Handel / Mason', group: 'fast',
    bpm: 124, beats: 4, duty: 0.25, perc: true, verified: true,
    mel: 'c5:1.5 b4:.5 a4:1 g4:1.5 f4:.5 | e4 d4 c4:2 | g4 a4:1.5 a4:.5 b4:1.5 b4:.5 | c5:3 c5 | ' +
         'c5 b4 a4 g4 g4:1.5 f4:.5 | e4 c5 c5 b4 a4 g4 g4:1.5 f4:.5 | e4 e4 e4 e4 e4:.5 f4:.5 g4:1.5 f4:.5 e4 d4 d4 d4 d4:.5 e4:.5 f4:1.5 e4:.5 d4 c4 | c5:4',
    bass: 'c3 c3 c3 g3 c3 f3 c3 g3 c3 c3 c3 g3 c3' },

  { id: 'hark', title: 'Hark! The Herald Angels Sing', artist: 'Mendelssohn (1840)', group: 'fast',
    bpm: 120, beats: 4, pickup: 1, duty: 0.25, perc: true, verified: true,
    mel: 'c5 | f5 f5 f5:2 | f5 g5 a5:2 | a5 g5 f5 e5 | f5:3 c5 | ' +
         'f5 f5 f5:2 | f5 g5 a5:2 | a5 g5 f5 e5 | f5:3 c5 | ' +
         'c6 c6 c6 a5 | b5:2 g5:2 | a5 a5 f5 f5 | g5:3 c5',
    bass: 'f3 f3 f3 c3 f3 f3 f3 c3 c3 f3 c3 f3' },

  { id: 'angels', title: 'Angels We Have Heard on High', artist: 'Traditional', group: 'fast',
    bpm: 120, beats: 4, pickup: 1, duty: 0.25, perc: true, verified: false,
    mel: 'g4 | c5:1.5 c5:.5 c5 b4 | a4:1.5 g4:.5 a4:2 | g4:.5 a4:.5 b4:.5 c5:.5 d5 g4 | e5:3 g4 | ' +
         'c5:1.5 c5:.5 c5 b4 | a4:1.5 g4:.5 a4:2 | g4:.5 a4:.5 b4:.5 c5:.5 d5 g4 | c5:4 | ' +
         'g5:4 | g5:.5 f5:.5 e5:.5 d5:.5 e5:1 d5:1 | c5:4',
    bass: 'c3 c3 f3 g3 c3 c3 f3 g3 c3 g3 c3' },

  { id: 'dingdong', title: 'Ding Dong Merrily on High', artist: 'Traditional (1588)', group: 'fast',
    bpm: 132, beats: 4, duty: 0.25, perc: true, verified: false,
    mel: 'g5:2 g5:.5 f5:.5 e5:.5 d5:.5 | c5:2 c5:.5 d5:.5 e5:.5 c5:.5 | d5:.5 e5:.5 f5:.5 e5:.5 d5:.5 c5:.5 b4:1 | c5:4',
    bass: 'c3 f3 g3 c3' },

  { id: 'carolbells', title: 'Carol of the Bells', artist: 'Leontovych (1914)', group: 'fast',
    bpm: 148, beats: 3, duty: 0.25, perc: false, verified: false,
    mel: 'g4:1 f#4:.5 g4:.5 e4:1 | g4:1 f#4:.5 g4:.5 e4:1 | g4:1 f#4:.5 g4:.5 e4:1 | g4:1 f#4:.5 g4:.5 e4:1 | ' +
         'b4:1 a4:.5 b4:.5 g4:1 | b4:1 a4:.5 b4:.5 g4:1 | b4:1 a4:.5 b4:.5 g4:1 | b4:1 a4:.5 b4:.5 g4:1',
    bass: 'e3m e3m e3m e3m e3m e3m e3m e3m' },

  { id: 'housetop', title: 'Up on the Housetop', artist: 'Hanby (1864)', group: 'fast',
    bpm: 132, beats: 4, duty: 0.25, perc: true, verified: false,
    mel: 'g4:.5 g4:.5 e5 c5:.5 e5:.5 g4 | f4 d5 b4:2 | g4:.5 g4:.5 e5 c5:.5 e5:.5 g4 | f4 d5 b4:2 | ' +
         'c5:.5 c5:.5 c5 c5:.5 c5:.5 c5 | e5 d5 c5 b4 | c5:4',
    bass: 'c3 g3 c3 g3 c3 g3 c3' },

  { id: 'godrest', title: 'God Rest Ye Merry, Gentlemen', artist: 'Traditional', group: 'fast',
    bpm: 112, beats: 4, pickup: 1, duty: 0.25, perc: true, verified: false,
    mel: 'e4 | a4:1.5 a4:.5 a4 e4 | f4 e4 d4 e4 | c5 b4 a4 g#4 | a4:3 e4 | ' +
         'a4:1.5 a4:.5 a4 e4 | f4 e4 d4 e4 | c5 b4 a4 g#4 | a4:3 r',
    bass: 'a2m a2m d3m e3 a2m a2m d3m e3' },

  { id: 'wenceslas', title: 'Good King Wenceslas', artist: 'Traditional', group: 'fast',
    bpm: 112, beats: 4, duty: 0.25, perc: true, verified: false,
    mel: 'c5 c5 c5 d5 | c5 c5 g4:2 | a4 g4 a4 b4 | c5:3 r | ' +
         'c5 c5 c5 d5 | c5 c5 g4:2 | a4 g4 a4 b4 | c5:3 r | ' +
         'g5 g5 g5 e5 | f5 f5 c5:2 | d5 c5 d5 e5 | f5 e5 d5 g4',
    bass: 'c3 c3 f3 c3 c3 c3 f3 c3 c3 f3 g3 c3' },

  /* (Silent Night, above, is the finale: it plays in the last scenes and is never handed out as an unlock) */
  { id: 'tannenbaum', title: 'O Christmas Tree (O Tannenbaum)', artist: 'Traditional', group: 'slow',
    bpm: 84, beats: 3, pickup: 1, duty: 0.5, perc: false, verified: true,
    mel: 'd4 | g4:1.5 g4:.5 g4 | b4:1.5 a4:.5 a4 | a4:1.5 g4:.5 g4 | g4:2 r | ' +
         'g4:1.5 g4:.5 g4 | b4:1.5 a4:.5 a4 | a4 g4 f#4 | g4:3 | ' +
         'd5:1.5 d5:.5 d5 | d5:1.5 e5:.5 d5 | c5 b4 a4 | b4:2 d4 | ' +
         'g4:1.5 g4:.5 g4 | b4:1.5 a4:.5 a4 | a4 g4 f#4 | g4:3',
    bass: 'g3 g3 d3 g3 g3 g3 d3 g3 g3 g3 d3 g3 g3 g3 d3 g3' }
];
