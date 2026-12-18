// Optional practice never enters an assessed lesson or writes its storage.
const pilot = (() => {
  const key = 'ctutor_demo_v1',
    intervals = [1, 3, 7, 14, 30];
  const today = () => {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  };
  const tasks = [
    { id: 'tree', part: 1, title: 'Meet 木', ch: '木', type: 'intro' },
    {
      id: 'count',
      part: 1,
      title: 'Watch and count',
      ch: '木',
      q: 'How many strokes make 木?',
      options: ['3', '4', '5'],
      answer: '4',
      cue: 'Count each new line, even when two lines cross.',
      why: 'Four strokes. Across, down, then two sloping strokes.',
    },
    {
      id: 'first',
      part: 1,
      title: 'Look again',
      ch: '木',
      q: 'Which way does the first stroke go?',
      options: ['Across →', 'Down ↓'],
      answer: 'Across →',
      cue: 'Watch where the brush starts.',
      why: 'Start on the left and move to the right.',
    },
    {
      id: 'compare',
      part: 2,
      title: 'Spot the difference',
      ch: '本',
      q: 'Which has an extra short line near the bottom?',
      options: ['木', '本'],
      answer: '本',
      cue: 'Look below the two sloping strokes.',
      why: '本 has a short line across the lower part. It comes last.',
    },
    { id: 'book', part: 2, title: 'Counting books', ch: '本', type: 'intro' },
    { id: 'woodPad', part: 3, title: 'Watch and write', ch: '木', type: 'write' },
    { id: 'bookPad', part: 3, title: 'One more stroke', ch: '本', type: 'write' },
    { id: 'words', part: 4, title: 'Two garden finds', type: 'words' },
    {
      id: 'ear',
      part: 4,
      title: 'Listen for a character',
      ch: '木',
      audio: '木头',
      q: 'Which character did you hear in the phrase?',
      options: ['木', '本'],
      answer: '木',
      cue: 'Think about the word for wood.',
      why: '木头 · mùtou means wood. It starts with 木.',
    },
    {
      id: 'meaning',
      part: 4,
      title: 'A book from the shelf',
      ch: '本',
      q: 'In 一本书, what does 本 help us do?',
      options: ['Count books', 'Name the material'],
      answer: 'Count books',
      cue: '书 names the book. Think about “one”.',
      why: '本 is the counting word. 书 is the book.',
    },
    {
      id: 'toy',
      part: 5,
      title: 'Remember and write',
      type: 'recall',
      ch: '木',
      q: 'A toy boat is made of wood. Write the character for wood.',
    },
    {
      id: 'library',
      part: 5,
      title: 'At the library',
      type: 'recall',
      ch: '本',
      q: 'You borrow one book. Write the counting word between 一 and 书.',
    },
    {
      id: 'twig',
      part: 5,
      title: 'A new day',
      type: 'recall',
      ch: '木',
      q: 'A pencil is made from wood. Write the character for that material.',
    },
    {
      id: 'shelf',
      part: 5,
      title: 'A new day',
      type: 'recall',
      ch: '本',
      q: 'You pick one comic book. Write the counting word for the book.',
    },
  ];
  const byId = (id) => tasks.find((t) => t.id === id);
  const initial = () => ({ version: 1, step: 'tree', log: [], gap: 0, turn: {}, run: 0 });
  let s = initial(),
    raw,
    blocked = false,
    serial = 0,
    writer,
    movie = [],
    current;
  try {
    raw = localStorage.getItem(key);
    if (raw !== null) {
      const d = readJSON(raw);
      requireData(
        d.version === 1 &&
          (byId(d.step) || d.step === 'finish') &&
          Array.isArray(d.log) &&
          object(d.turn) &&
          count(d.gap) &&
          d.gap < intervals.length &&
          count(d.run) &&
          d.log.every((e) => object(e) && byId(e.id)) &&
          (!d.queue || (Array.isArray(d.queue) && d.queue.every(byId))),
      );
      requireData(d.due === undefined || count(d.due));
      s = d;
    }
  } catch {
    blocked = true;
  }
  function save() {
    try {
      if (blocked || localStorage.getItem(key) !== raw) throw Error();
      const next = JSON.stringify(s);
      localStorage.setItem(key, next);
      raw = next;
    } catch {
      blocked = true;
    }
    if (blocked && $('demo-warning'))
      $('demo-warning').textContent = 'Demo changes are temporary. Your saved copy is untouched.';
  }
  const due = () => s.step === 'finish' && s.due <= today();
  const label = () =>
    due()
      ? 'Review today'
      : s.step === 'finish'
        ? 'Revisit demo'
        : s.step === 'tree'
          ? 'Try the demo'
          : 'Resume demo';
  const btn = (id, text, style = '') => '<button id="' + id + '" class="' + style + '">' + text + '</button>';
  const listen = (text) =>
    '<button class="listen" data-say="' + text + '" aria-label="Hear ' + text + '">◖)) Listen</button>';
  function stop() {
    serial++;
    movie.forEach((a) => a.cancel());
    movie = [];
    writer?.cancelQuiz();
    writer = null;
  }
  function open() {
    if (due()) {
      const supported = s.log.filter((x) => x.help || x.misses).at(-1);
      s.queue = byId(supported?.id)?.ch === '本' ? ['shelf', 'twig'] : ['twig', 'shelf'];
      s.step = s.queue.shift();
      s.delayed = true;
      s.run++;
      s.turn = {};
      save();
    }
    state.mode = 'learner';
    state.navStack = [{ screenId: 'learner', title: 'Learn' }];
    navigateTo('pilot', 'Spot the difference');
    render();
  }
  function advance() {
    if (s.step === 'finish') return;
    const index = tasks.indexOf(current);
    s.step = s.delayed ? s.queue.shift() || 'finish' : index === 11 ? 'finish' : tasks[index + 1].id;
    s.turn = {};
    if (s.step === 'finish') {
      const recent = s.log.filter((x) => x.run === s.run);
      if (s.delayed) {
        const clean =
          recent.length === 2 && recent.every((x) => x.mode === 'blank' && !x.misses && !x.help && !x.model);
        s.gap = clean ? Math.min(4, s.gap + 1) : 0;
      }
      if (s.delayed || !s.due) s.due = today() + intervals[s.gap];
      s.delayed = false;
    }
    save();
    render();
  }
  function record(mode) {
    if (s.turn.done) return;
    s.turn.done = true;
    s.log.push({
      id: s.step,
      run: s.run,
      day: today(),
      mode,
      delayed: !!s.delayed,
      help: !!s.turn.help,
      model: !!s.turn.model,
      misses: s.turn.misses || 0,
    });
    s.log = s.log.slice(-150);
    save();
  }
  function feedback(text, mood) {
    $('response').textContent = text;
    buddy($('pal'), mood);
  }
  function success(text, mode) {
    record(mode);
    feedback(text, 'good');
    $('actions').innerHTML = btn('next', 'Next →', 'primary');
    $('next').onclick = advance;
    $('next').focus({ preventScroll: true });
    $('next').scrollIntoView({ block: 'nearest' });
  }
  function finish() {
    const events = s.log.filter((x) => x.run === s.run);
    const writes = events.filter((x) => x.mode === 'blank' && !x.help && !x.model && !x.misses).length;
    const helped = events.filter((x) => x.misses || x.help || x.model).length;
    $('pilot').innerHTML =
      '<article class="activity finish"><div class="buddy" id="pal"></div><h2>很好！ Garden walk complete</h2><p>You explored wood and the counting word for books.</p><p>' +
      writes +
      ' blank writing checks without extra help · ' +
      helped +
      ' activities with a model, hint or correction.</p><p>Next short review in ' +
      Math.max(1, s.due - today()) +
      ' day(s). No stickers or lesson points change here.</p>' +
      btn('leave', 'Back to lessons', 'primary') +
      btn('again', 'Explore again', 'link') +
      '<p id="demo-warning"></p></article>';
    buddy($('pal'), 'good', 'finish');
    $('leave').onclick = enterLearnerMode;
    $('again').onclick = () => {
      s.run++;
      s.step = 'tree';
      s.turn = {};
      save();
      render();
    };
    save();
  }
  function render() {
    stop();
    stopVoice();
    $('screen-pilot').scrollTop = 0;
    if (s.step === 'finish') return finish();
    current = byId(s.step);
    const t = current;
    $('pilot').innerHTML =
      '<article class="activity"><div class="row"><div><small>Demo · ' +
      (s.delayed ? 'Later review' : 'Step ' + t.part + ' of 5') +
      '</small><h2 tabindex="-1">' +
      t.title +
      '</h2></div><div class="buddy" id="pal"></div></div><div id="scene"></div><p id="response" role="status"></p><div id="actions"></div><p id="sound" role="status"></p><p id="demo-warning"></p></article><div class="row foot"><button class="link" onclick="enterLearnerMode()">‹ Lessons</button><span>Practice only · Mandarin review pending</span></div>';
    $('pilot').querySelector('h2').focus({ preventScroll: true });
    buddy($('pal'), '', t.id);
    save();
    if (s.turn.done) {
      success('You finished this check. Continue when you’re ready.');
      return;
    }
    const scene = $('scene'),
      actions = $('actions');
    if (t.type === 'intro' || t.type === 'words') {
      if (t.id === 'words') {
        scene.innerHTML =
          '<p>Listen, then say each phrase yourself.</p><div class="word-pair">' +
          word('木头', 'mùtou', 'wood') +
          word('一本书', 'yì běn shū', 'one book') +
          '</div><p>Listen for the light second syllable in 木头.</p>';
      } else {
        scene.innerHTML =
          '<div class="showcase">' +
          (t.id === 'tree' ? '<img src="assets/tree.svg" alt="A tree">' : '') +
          '<div id="model"></div><div><strong>' +
          (t.id === 'tree' ? 'mù' : 'běn') +
          '</strong>' +
          listen(t.ch) +
          '</div></div>' +
          (t.id === 'tree'
            ? '<p>Wood comes from trees. Here, 木 means wood.</p>'
            : '<p><b lang="zh">一本书</b> · yì běn shū · one book ' +
              listen('一本书') +
              '</p><p>书 means book. 本 helps count books. 一 is yī alone and sounds like yì here.</p>') +
          controls();
        model(t.ch, t.id === 'book');
      }
      actions.innerHTML = btn('next', t.id === 'words' ? 'Try listening →' : 'Next →', 'primary');
      $('next').onclick = advance;
    } else if (t.type === 'write' || t.type === 'recall') writing(t);
    else question(t);
    scene.querySelectorAll('[data-say]').forEach(
      (b) =>
        (b.onclick = async () => {
          const ticket = serial;
          const ok = await pronounce(b.dataset.say);
          if (ticket === serial)
            $('sound').textContent = ok ? '' : 'No local Mandarin sound. Read along or try Listen again.';
        }),
    );
  }
  function word(ch, py, en) {
    return '<div><b lang="zh">' + ch + '</b><p>' + py + ' · ' + en + '</p>' + listen(ch) + '</div>';
  }
  const controls = () =>
    '<div class="tools">' +
    btn('watch', '▶ Watch') +
    btn('slow', 'Slow') +
    btn('pause', 'Pause') +
    btn('step', 'One stroke') +
    '</div>';
  async function model(ch, highlight = false) {
    const target = $('model'),
      ticket = serial;
    try {
      const data = await loadCharData(ch);
      if (ticket !== serial || !target.isConnected) return;
      const svg =
        '<svg viewBox="0 0 1024 1024" role="img" aria-label="' +
        ch +
        '" lang="zh"><g transform="translate(0 900) scale(1 -1)">' +
        data.strokes
          .map(
            (path, i) =>
              '<clipPath id="mask' +
              i +
              '"><path d="' +
              path +
              '"/></clipPath><path d="' +
              path +
              '" fill="#e8e6f3"/><polyline clip-path="url(#mask' +
              i +
              ')" points="' +
              data.medians[i].map((p) => p.join(',')).join(' ') +
              '" stroke="' +
              (highlight && i === 4 ? '#ae3924' : '#29254b') +
              '" stroke-width="210" stroke-linecap="round" stroke-linejoin="round" fill="none" pathLength="1"/>',
          )
          .join('') +
        '</g></svg>';
      target.innerHTML = svg;
      if (highlight) {
        target.tabIndex = 0;
        target.setAttribute('role', 'button');
        target.setAttribute('aria-label', 'Explain the short stroke');
        target.insertAdjacentHTML(
          'beforeend',
          '<span class="bubble">The short line goes across last.</span>',
        );
        target.onclick = () => {
          target.classList.toggle('explain');
        };
      }
      const lines = [...target.querySelectorAll('polyline')];
      let step = 0;
      function reset() {
        movie.forEach((a) => a.cancel());
        movie = [];
        step = 0;
        lines.forEach((l) => {
          l.style.strokeDasharray = '1';
          l.style.strokeDashoffset = '1';
        });
        if ($('pause')) $('pause').textContent = 'Pause';
      }
      function play(speed) {
        reset();
        $('watch').textContent = 'Replay';
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        lines.forEach((l, i) =>
          movie.push(
            l.animate([{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }], {
              duration: still ? 1 : speed,
              delay: i * (speed + 220),
              fill: 'forwards',
              easing: 'ease-in-out',
            }),
          ),
        );
      }
      if (!$('watch')) return;
      $('watch').onclick = () => play(520);
      $('slow').onclick = () => play(1150);
      $('step').onclick = () => {
        if (movie.length || step === lines.length) reset();
        if (!step) reset();
        lines[step++].style.strokeDashoffset = '0';
      };
      $('pause').onclick = () => {
        if (!movie.length) return;
        const pause = movie.some((a) => a.playState === 'running');
        movie.forEach((a) => (pause ? a.pause() : a.play()));
        $('pause').textContent = pause ? 'Resume' : 'Pause';
      };
    } catch {
      if (ticket === serial) target.textContent = ch + ' · Strokes unavailable';
    }
  }
  function question(t) {
    const scene = $('scene');
    const playback = t.audio
      ? btn('hear', 'Listen', 'primary') + btn('read', 'Read instead', 'link') + '<p id="transcript"></p>'
      : '';
    scene.innerHTML =
      (['first', 'count'].includes(t.id) ? '<div id="model"></div>' + controls() : '') +
      '<h3>' +
      t.q +
      '</h3>' +
      playback +
      '<div id="answers"></div><div id="support"></div>';
    if ($('model')) model(t.ch);
    if (
      !Array.isArray(s.turn.order) ||
      s.turn.order.length !== t.options.length ||
      !s.turn.order.every((i) => count(i) && i < t.options.length)
    ) {
      s.turn.order = t.options.map((_, i) => i);
      for (let i = s.turn.order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [s.turn.order[i], s.turn.order[j]] = [s.turn.order[j], s.turn.order[i]];
      }
      save();
    }
    function options() {
      $('answers').replaceChildren();
      for (const i of s.turn.order) {
        const b = document.createElement('button');
        b.textContent = t.options[i];
        b.className = ['木', '本'].includes(b.textContent) ? 'glyph' : '';
        b.onclick = () => {
          if (s.turn.done) return;
          if (t.options[i] === t.answer) {
            $('answers')
              .querySelectorAll('button')
              .forEach((x) => (x.disabled = true));
            if (t.id === 'compare') {
              reveal(true);
              $('support').querySelector('p').remove();
            }
            success(t.why, t.audio ? (s.turn.read ? 'reading' : 'listening') : 'choice');
          } else {
            s.turn.misses = (s.turn.misses || 0) + 1;
            save();
            feedback(t.cue, 'low');
            if (s.turn.misses >= 2) {
              reveal();
              feedback('Try the example again with the clue.', 'concern');
            }
          }
        };
        $('answers').append(b);
      }
    }
    function reveal(after = false) {
      if (!after && !s.turn.done) {
        s.turn.model = true;
        save();
      }
      $('support').innerHTML = (t.id === 'compare' ? '<div id="model"></div>' : '') + '<p>' + t.why + '</p>';
      if (t.id === 'compare') model('本', true);
    }
    function help() {
      if (s.turn.help || s.turn.misses) {
        reveal();
        feedback('Try again with the example.', 'wave');
      } else {
        s.turn.help = true;
        save();
        feedback(t.cue, 'look');
        $('hint').textContent = 'Show me';
      }
    }
    $('actions').innerHTML = btn('hint', 'Hint', 'link');
    $('hint').onclick = help;
    if (t.audio) {
      $('hint').hidden = true;
      $('hear').onclick = async () => {
        const ticket = serial;
        const play = pronounce(t.audio),
          v = voiceVersion,
          ok = await play;
        if (ticket !== serial || v !== voiceVersion || s.turn.done) return;
        $('sound').textContent = ok ? '' : 'Sound unavailable. Retry or choose Read instead.';
        if (ok) {
          options();
          $('hint').hidden = false;
        }
      };
      $('read').onclick = () => {
        if (s.turn.done) return;
        stopVoice();
        s.turn.read = true;
        save();
        $('transcript').textContent = t.audio + ' · mùtou';
        options();
        $('hint').hidden = false;
      };
    } else options();
    if (s.turn.model && !t.audio) reveal();
  }
  function writing(t) {
    const recall = t.type === 'recall';
    $('scene').innerHTML =
      '<p>' +
      (t.q || 'Watch ' + t.ch + ', then trace it or try a blank square.') +
      '</p><div id="drawing"></div><div class="tools">' +
      btn('trace', recall ? 'Show an outline' : 'Trace') +
      btn('blank', recall ? 'Restart' : 'Try without outlines') +
      btn('show', 'Show me again') +
      '</div>';
    $('actions').innerHTML = btn('alternative', 'Choose instead', 'link') + btn('pass', 'Move on', 'link');
    $('pass').onclick = () => {
      record('skipped');
      advance();
    };
    $('alternative').onclick = () => {
      stop();
      s.turn.help = true;
      save();
      question({
        ...t,
        id: 'alternative',
        options: ['木', '本'],
        answer: t.ch,
        q: t.q?.replace('Write', 'Choose') || 'Find ' + t.ch + '.',
        cue: t.ch === '木' ? 'Look for four strokes.' : 'Find the short bottom line.',
        why: t.ch === '木' ? '木 is the wood character.' : '本 helps count books.',
      });
    };
    function show() {
      stop();
      s.turn.model = true;
      save();
      $('drawing').innerHTML = '<div id="model"></div>' + controls();
      model(t.ch, t.ch === '本');
      feedback('Watch where each stroke starts. Choose Trace when ready.', 'look');
    }
    function pad(outline) {
      stop();
      const ticket = serial;
      if (outline) s.turn.help = true;
      save();
      $('drawing').innerHTML = '<div class="pad" aria-label="Writing square"></div>';
      const box = $('drawing').firstChild,
        size = Math.floor(box.clientWidth);
      feedback(
        outline ? 'Follow the strokes in order.' : 'Write in the square. Each stroke is checked.',
        'rest',
      );
      writer = HanziWriter.create(box, t.ch, {
        width: size,
        height: size,
        padding: 14,
        showCharacter: false,
        showOutline: outline,
        showHintAfterMisses: outline ? 2 : false,
        highlightOnComplete: false,
        strokeColor: '#332263',
        outlineColor: '#c9c4df',
        drawingColor: '#147553',
        charDataLoader: hanziCharDataLoader,
        onLoadCharDataError: () => {
          if (ticket === serial) feedback('Strokes unavailable. Choose instead or try again.', 'low');
        },
      });
      writer.quiz({
        onMistake: () => {
          if (ticket !== serial) return;
          s.turn.misses = (s.turn.misses || 0) + 1;
          save();
          feedback(
            s.turn.misses === 1
              ? 'Check the direction of your stroke.'
              : 'Watch the strokes again or try the outline.',
            'low',
          );
          if (s.turn.misses === 2)
            queueMicrotask(() => {
              if (ticket === serial) show();
            });
        },
        onComplete: () => {
          if (ticket !== serial) return;
          $('scene')
            .querySelectorAll('button')
            .forEach((b) => (b.disabled = true));
          success(
            outline ? 'You followed the outline.' : 'You finished the blank square.',
            outline ? 'trace' : 'blank',
          );
        },
      });
    }
    $('trace').onclick = () => pad(true);
    $('blank').onclick = () => pad(false);
    $('show').onclick = show;
    if (recall) pad(false);
    else show();
  }
  function resize() {
    const pad = document.querySelector('#drawing .pad');
    if (writer && pad?.clientWidth)
      writer.updateDimensions({ width: pad.clientWidth, height: pad.clientWidth });
  }
  return { open, stop, label, resize };
})();
