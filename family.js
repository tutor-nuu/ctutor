let writerVersion = 0,
  voiceVersion = 0,
  finishVoice,
  lastPage,
  pose,
  currentMood;
const bags = {},
  lastPose = {};
const active = (id) => $('screen-' + id).classList.contains('active');
function preference(key, fallback = '') {
  try {
    return localStorage.getItem('ctutor_' + key) || fallback;
  } catch {
    return fallback;
  }
}
function prefer(key, value) {
  try {
    localStorage.setItem('ctutor_' + key, value);
  } catch {
    alert('Unable to save preferences on this device.');
  }
}
const useDictionary = () => preference('dictionary') === 'yes';
function stage(l) {
  if (!l.progress) return l.completions.length ? '✓ Completed · Practise again' : 'Start Guided Trace';
  const p = l.progress,
    done = p.completedSections;
  for (const s of SECTIONS) if (!done.includes(s.id)) return 'Continue · ' + s.name;
  return p.sectionScores.tingxie === 40 ? 'Ready to finish' : 'Review available';
}
function modal(title, html) {
  const d = $('popup');
  d.innerHTML =
    '<div class="row"><h2 id="pop-title">' +
    title +
    '</h2><button aria-label="Close" onclick="this.closest(\'dialog\').close()">×</button></div>' +
    html;
  if (!d.open) d.showModal();
}
function buddy(where, mood = '', page = lastPage) {
  if (!where) return;
  let animal = preference('friend', 'otter');
  if (!['otter', 'gecko', 'small'].includes(animal)) animal = 'otter';
  if (page !== lastPage || !pose) {
    lastPage = page;
    if (!bags[animal]?.length) bags[animal] = ['rest', 'wave', 'stretch', 'curl', 'look'];
    const bag = bags[animal],
      choices = bag.filter((p) => p !== lastPose[animal]);
    pose = choices[Math.floor(Math.random() * choices.length)] || bag[0];
    lastPose[animal] = pose;
    bag.splice(bag.indexOf(pose), 1);
  }
  currentMood = mood;
  const suffix = mood === 'good' ? '' : '-' + (mood || pose);
  where.innerHTML =
    '<button class="friend ' +
    mood +
    '" aria-label="Choose companion" onclick="chooseFriend()">' +
    (animal === 'small' ? 'Buddy' : '<img src="assets/companion-' + animal + suffix + '.webp" alt="">') +
    '</button>';
}
function chooseFriend() {
  modal(
    'Choose a companion',
    '<div class="choices">' +
      ['otter', 'gecko']
        .map(
          (a) =>
            '<button data-friend="' +
            a +
            '"><img src="assets/companion-' +
            a +
            '-rest.webp" alt="">' +
            (a === 'otter' ? 'Otter' : 'Gecko') +
            '</button>',
        )
        .join('') +
      '</div><button data-friend="small">Minimise</button>',
  );
  document.querySelectorAll('[data-friend]').forEach(
    (b) =>
      (b.onclick = () => {
        prefer('friend', b.dataset.friend);
        pose = null;
        buddy(document.querySelector('.active .buddy'), currentMood);
        $('popup').close();
      }),
  );
}
function progress() {
  const lessons = Storage.getLessons();
  modal(
    'Your progress',
    '<p>' +
      lessons.filter((l) => l.progress || l.completions.length).length +
      ' started · ' +
      lessons.filter((l) => l.completions.length).length +
      ' completed · ' +
      Storage.getStickerCount() +
      ' stickers</p>' +
      lessons
        .map(
          (l) =>
            '<button class="progress-item">' +
            esc(l.name) +
            '<br>' +
            stage(l) +
            (l.completions.length ? ' · Latest ' + l.completions.at(-1).score + '/100' : '') +
            '</button>',
        )
        .join('') +
      '<p>Points include corrections. A trace uses an outline. Free Trace keeps a model. 听写 begins with sound.</p><button onclick="pilot.open()">' +
      pilot.label() +
      '</button>',
  );
  document.querySelectorAll('.progress-item').forEach(
    (b, i) =>
      (b.onclick = () => {
        enterLearnerMode();
        startLesson(lessons[i].id);
      }),
  );
}
function menu() {
  const actions = {
    Home: goHome,
    Learn: enterLearnerMode,
    'Writing practice': () => catalogue('Writing practice'),
    听写: () => catalogue('听写'),
    Review: () => catalogue('Review'),
    Progress: progress,
    'Sticker book': () => {
      enterLearnerMode();
      navigateTo('stickers', 'Sticker book');
    },
    'Parent & Teacher': () => {
      goHome();
      showPinEntry('parent');
    },
    Help: () =>
      modal(
        'Help',
        '<p>Choose a lesson, then the next open step. Finish a section to save it. Leave a section to repeat it later. Use Strokes to watch, or Restart to clear your character.</p><p>For 听写, use a local Mandarin voice or ask an adult to read from a separate list. Pause to practise with a model. Skip marks a dictation character for review.</p><p>For backups, open Parent &amp; Teacher and expand Backup, sharing &amp; audio. Links are readable by recipients and may reach host logs.</p><button onclick="chooseFriend()">Choose companion</button>',
      ),
  };
  modal(
    '写华语',
    '<div class="launch-grid">' +
      Object.keys(actions)
        .map((t) => '<button>' + t + '</button>')
        .join('') +
      '</div>',
  );
  document.querySelectorAll('.launch-grid button').forEach(
    (b, i) =>
      (b.onclick = () => {
        $('popup').close();
        Object.values(actions)[i]();
      }),
  );
}
function catalogue(title) {
  enterLearnerMode();
  $('catalogue').textContent = title;
  const message = {
    'Writing practice': 'Choose a lesson for Guided Trace or Free Trace.',
    听写: 'Choose a lesson. Finish both traces or ask for approval first.',
    Review: 'Choose a lesson with revision available, or revisit the demo.',
  };
  $('catalogue-note').textContent = message[title];
}
function dress(id) {
  const screen = $('screen-' + id);
  screen.scrollTop = 0;
  screen.tabIndex = -1;
  screen.focus({ preventScroll: true });
  $('crumb').textContent =
    {
      learner: 'Learn',
      parent: 'Parent',
      pilot: 'Demo',
      practice: 'Write',
      'section-menu': 'Lessons',
      'lesson-review': 'Lessons',
    }[id] || '';
  $('crumb').hidden =
    ['home', 'practice', 'pilot', 'parent', 'learner'].includes(id) || !$('crumb').textContent;
  $('btn-mode-switch').textContent = state.mode === 'parent' ? 'Parent' : 'Learner';
  $('btn-mode-switch').title = state.mode === 'parent' ? 'Go to learner' : 'Open parent PIN';
  $('btn-mode-switch').setAttribute('aria-label', $('btn-mode-switch').title);
  const testing = id === 'practice' && state.activeSectionId === 'tingxie';
  $('launcher').hidden = testing;
  $('btn-mode-switch').hidden = testing;
  if (id === 'learner') {
    $('catalogue').textContent = 'Learn';
    $('catalogue-note').textContent = 'Choose a lesson to see your next step.';
    document.querySelector('.demo-link span').textContent = pilot.label() + ' →';
  }
  if (id === 'home') {
    const l = (preference('data') ? Storage.getLessons() : []).find((l) => l.progress);
    $('btn-enter-learner').textContent = l ? 'Continue learning →' : 'Choose a lesson →';
    $('try-demo').textContent = pilot.label() + ' · 木 and 本';
    $('home-status').innerHTML = '<button class="link" onclick="progress()">Your progress →</button>';
  }
  buddy(screen.querySelector('.buddy'), id === 'reward' ? 'good' : '', id);
}
function leaveActivity() {
  $('popup').close();
  stopVoice();
  pilot.stop();
  gate(false);
  if (active('practice')) {
    destroyWriters();
    unlockAnim();
    state.activeSectionId = null;
    state.waitingPrompt = false;
    [els.failDialog, els.netErrorDialog, els.successOverlay].forEach((el) => el.classList.add('hidden'));
  }
}
function stopVoice() {
  voiceVersion++;
  finishVoice?.(false);
  try {
    window.speechSynthesis?.cancel();
  } catch {}
}
async function pronounce(text) {
  stopVoice();
  const token = voiceVersion,
    synth = window.speechSynthesis;
  if (!synth) return false;
  try {
    const voices = () =>
      synth
        .getVoices()
        .filter(
          (v) =>
            v.localService &&
            /^(zh|cmn)(-Hans)?-(CN|SG|TW)$/i.test(v.lang.replaceAll('_', '-')) &&
            !/cantonese|yue|广东|粵/i.test(v.name),
        );
    if (!voices().length) await new Promise((r) => setTimeout(r, 650));
    if (token !== voiceVersion) return false;
    const v = voices().sort((a, b) => Number(!/CN$/i.test(a.lang)) - Number(!/CN$/i.test(b.lang)))[0];
    if (!v) return false;
    return await new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v;
      u.lang = v.lang;
      u.rate = 0.82;
      const timer = setTimeout(() => done(false), Math.max(7000, text.length * 1600));
      function done(ok) {
        clearTimeout(timer);
        if (finishVoice === done) finishVoice = null;
        resolve(ok);
      }
      finishVoice = done;
      u.onend = () => done(token === voiceVersion);
      u.onerror = () => done(false);
      synth.speak(u);
    });
  } catch {
    return false;
  }
}
async function testSpeech() {
  alert(
    (await pronounce('你好'))
      ? 'Mandarin playback finished. Please check the sound and pronunciation.'
      : 'Install a local Mandarin voice and try again.',
  );
}
function gate(locked) {
  state.waitingPrompt = locked;
  els.quizWriterTarget.inert = locked;
  els.btnSkip.disabled = locked;
  els.btnRestart.disabled = locked;
}
function adultPrompt() {
  stopVoice();
  gate(false);
  document.querySelector('.tingxie-hint').textContent = 'Write what you heard.';
}
async function speakText(text) {
  const formal = state.activeSectionId === 'tingxie',
    hint = document.querySelector('.tingxie-hint');
  if (formal) {
    gate(true);
    hint.textContent = 'Listen first…';
    $('adult').textContent = 'Adult read item ' + (getCurrentPhraseIdx() + 1);
  }
  const play = pronounce(text),
    token = voiceVersion,
    ok = await play;
  if (token !== voiceVersion || !active('practice')) return;
  if (formal) {
    gate(!ok);
    hint.textContent = ok
      ? 'Write what you heard.'
      : 'No sound? Retry, ask an adult to read the numbered item from their list, or pause.';
  } else if (!ok) $('writing-tip').textContent = 'No Mandarin audio. Tap the speaker to retry.';
}
function setupFamily() {
  $('launcher').onclick = menu;
  $('crumb').onclick = navBack;
  for (const b of document.querySelectorAll('#practice-controls button,.btn-speak,.btn-speak-large'))
    b.title = b.getAttribute('aria-label') || b.textContent;
  $('btn-back').title = 'Back';
  $('dictionary').checked = useDictionary();
  $('dictionary').onchange = (e) => {
    prefer('dictionary', e.target.checked ? 'yes' : 'no');
    state.dictCache = {};
  };
  $('catalogue').parentNode.insertAdjacentHTML('afterend', '<p id="catalogue-note"></p>');
  $('btn-enter-learner').addEventListener('click', () => {
    const l = (preference('data') ? Storage.getLessons() : []).find((l) => l.progress);
    if (l) startLesson(l.id);
  });
  document.addEventListener('keydown', (e) => {
    if (['Enter', ' '].includes(e.key) && e.target.matches('[role=button]')) {
      e.preventDefault();
      e.target.click();
    }
  });
  const enhance = () =>
    document
      .querySelectorAll(
        '.lesson-card,.section-menu-card:not(.locked),.owned,.stat-item-clickable,#stickers-card',
      )
      .forEach((el) => {
        if (!el.hasAttribute('tabindex')) {
          el.tabIndex = 0;
          el.setAttribute('role', 'button');
        }
      });
  new MutationObserver(enhance).observe(document.body, { childList: true, subtree: true });
  for (const [id, label] of [
    ['sticker-detail-dialog', 'Sticker details'],
    ['import-dialog', 'Import data'],
    ['net-error-dialog', 'Character unavailable'],
    ['fail-dialog', 'Try again'],
  ]) {
    const box = $(id);
    if (!box) continue;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', label);
    box.setAttribute('aria-modal', 'true');
    let prior;
    new MutationObserver(() => {
      if (!box.classList.contains('hidden')) {
        prior = document.activeElement;
        box.querySelector('button:not(.hidden)')?.focus();
      } else prior?.focus?.();
    }).observe(box, { attributes: true, attributeFilter: ['class'] });
    box.onkeydown = (e) => {
      if (e.key === 'Escape') {
        if (id === 'import-dialog') closeImportDialog();
        else if (id === 'sticker-detail-dialog') closeStickerDetail();
        else navBack();
      }
      if (e.key === 'Tab') {
        const items = [...box.querySelectorAll('button,textarea')].filter((x) => x.offsetWidth);
        e.preventDefault();
        items[(items.indexOf(e.target) + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
      }
    };
  }
  goHome();
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js', { scope: './' }).catch(() => {
    $('home-status').append(' Offline installation unavailable.');
  });
}

// Keep the current quiz and accepted strokes when the available space changes.
function padSize() {
  const area = $('practice-bottom');
  const short = innerHeight <= 530 && innerWidth > innerHeight;
  return Math.max(
    180,
    Math.min(area.clientWidth - 24, short ? innerHeight - 96 : Math.max(235, innerHeight - 400), 380),
  );
}
window.addEventListener('resize', () => {
  if (active('practice') && state.quizWriter) {
    const size = padSize();
    state.quizWriter.updateDimensions({ width: size, height: size });
  }
  if (active('pilot')) pilot.resize();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  stopVoice();
  if (active('practice') && state.waitingPrompt)
    document.querySelector('.tingxie-hint').textContent = 'Tap the speaker to try again.';
});
// A cancelled contact is not a completed stroke. Restart only that square.
document.addEventListener(
  'touchcancel',
  (event) => {
    if (event.target.closest('#quiz-writer-target') && active('practice') && !state.isAnimating) {
      restartCurrentTrace();
      $('writing-tip').textContent = 'Touch interrupted. Try this character again.';
    } else if (event.target.closest('.pad') && active('pilot')) {
      $('blank')?.click();
    }
  },
  true,
);
