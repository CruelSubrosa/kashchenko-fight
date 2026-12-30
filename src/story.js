'use strict';
window.fightStory = (() => {
  const STORIES = {
    flint: [
      { img: 'assets/story/flint/01.webp', ms: 2200, anim: 'kb-1', audio: 'lake' },
      { img: 'assets/story/flint/02.webp', ms: 2200, anim: 'kb-2', audio: 'lake' },
      { img: 'assets/story/flint/03.webp', ms: 2200, anim: 'kb-3', audio: 'city' },
      { img: 'assets/story/flint/04.webp', ms: 2700, anim: 'kb-4', audio: 'city', bubble: 'Деньги не проблема!' },
      { img: 'assets/story/flint/05.webp', ms: 1900, anim: 'kb-5', audio: 'sting1' },
      { img: 'assets/story/flint/06.webp', ms: 2300, anim: 'kb-6', audio: 'sting2' },
    ],
    brick: [
      { img: 'assets/story/brick/01.webp', ms: 2300, anim: 'kb-1', audio: 'city' },
      { img: 'assets/story/brick/02.webp', ms: 2200, anim: 'kb-2', audio: 'lake' },
      { img: 'assets/story/brick/03.webp', ms: 2900, anim: 'kb-6', audio: 'sting2', bubble: 'Интереснобою быть!', bubbleClass: 'story-bubble--top-center' },
    ],
    urban: [
      { img: 'assets/story/urban/01.webp', ms: 2600, anim: 'kb-still', audio: 'hum' },
      { img: 'assets/story/urban/02.webp', ms: 3000, anim: 'kb-still', audio: 'notify' },
      { img: 'assets/story/urban/03.webp', ms: 2800, anim: 'kb-3', audio: 'sting1', bubble: 'Жизнь с нуля.', bubbleClass: 'story-bubble--dry story-bubble--urban-3' },
    ],
    maslo: [
      { img: 'assets/story/maslo/01.webp', ms: 3000, anim: 'kb-still', audio: 'hum' },
      { img: 'assets/story/maslo/02.webp', ms: 3000, anim: 'kb-still', audio: 'hum', bubble: 'Я намба ван. Карина, давай начнём всё сначала…', bubbleClass: 'story-bubble--dry story-bubble--maslo-2' },
      { img: 'assets/story/maslo/03.webp', ms: 3000, anim: 'kb-still', audio: 'sting1' },
    ],
  };

  const ENDINGS = {
    brick: {
      cutToBlack: true,
      slides: [
        { img: 'assets/story/brick/end-01.webp', ms: 2700, anim: 'kb-5', audio: 'sting1', bubble: 'Ничья?! Ну офигеть…', bubbleClass: 'story-bubble--end1' },
        { img: 'assets/story/brick/end-02.webp', ms: 3100, anim: 'kb-3', audio: 'city', bubble: 'Ни мемуары, ни «Брепси» не прорекламил…', bubbleClass: 'story-bubble--end2' },
        { img: 'assets/story/brick/end-03.webp', ms: 2400, anim: 'kb-2', audio: 'sea' },
        { img: 'assets/story/brick/end-04.webp', ms: 2000, anim: 'kb-5', audio: 'sting1', bubble: 'ААА!', bubbleClass: 'story-bubble--end4' },
      ],
    },
    urban: {
      cutToBlack: true,
      slides: [
        { img: 'assets/story/urban/end-01.webp', ms: 2800, anim: 'kb-still', audio: 'overcast', bubble: 'Успешный грек.', bubbleClass: 'story-bubble--dry story-bubble--urban-e1' },
        { img: 'assets/story/urban/end-02.webp', ms: 2600, anim: 'kb-still', audio: 'hum' },
        { img: 'assets/story/urban/end-03.webp', ms: 2900, anim: 'kb-still', audio: 'notify' },
        { img: 'assets/story/urban/end-04.webp', ms: 2600, anim: 'kb-still', audio: 'hum', bubble: 'Жизнь с нуля.', bubbleClass: 'story-bubble--dry story-bubble--urban-e4' },
      ],
    },
    maslo: {
      cutToBlack: true,
      slides: [
        { img: 'assets/story/maslo/end-01.webp', ms: 2700, anim: 'kb-still', audio: 'overcast' },
        { img: 'assets/story/maslo/end-02.webp', ms: 3200, anim: 'kb-still', audio: 'hum' },
        { img: 'assets/story/maslo/end-03.webp', ms: 2800, anim: 'kb-still', audio: 'hum' },
        { img: 'assets/story/maslo/end-04.webp', ms: 2900, anim: 'kb-still', audio: 'notify' },
      ],
    },
  };

  let active = false;
  let current = null;
  let currentCutToBlack = false;
  let atBlackCut = false;
  let slideIdx = 0;
  let timer = 0;
  let onDone = null;

  const screen = document.getElementById('story-screen');
  const img = document.getElementById('story-img');
  const bubble = document.getElementById('story-bubble');
  const dots = document.getElementById('story-dots');
  const skipBtn = document.getElementById('story-skip');
  const endEl = document.getElementById('story-end');
  const endMenuBtn = document.getElementById('story-end-menu');

  function hasStory(heroId) {
    return Boolean(STORIES[heroId]);
  }

  function hasEnding(heroId) {
    return Boolean(ENDINGS[heroId]);
  }

  function isActive() {
    return active;
  }

  function buildDots(count) {
    if (!dots) return;
    dots.textContent = '';
    for (let i = 0; i < count; i++) {
      const d = document.createElement('span');
      d.className = 'story-dot';
      dots.append(d);
    }
  }

  function setDot(idx) {
    if (!dots) return;
    const all = dots.querySelectorAll('.story-dot');
    all.forEach((d, i) => d.classList.toggle('active', i === idx));
  }

  function showSlide(idx) {
    const slide = current[idx];
    if (!slide) return;
    img.src = slide.img;
    img.alt = '';
    img.className = 'story-img';
    void img.offsetWidth;
    img.classList.add(slide.anim);

    if (bubble) {
      if (slide.bubble) {
        bubble.textContent = slide.bubble;
        bubble.className = 'story-bubble' + (slide.bubbleClass ? ' ' + slide.bubbleClass : '');
        bubble.hidden = false;
        void bubble.offsetWidth;
        bubble.classList.add('story-pop');
      } else {
        bubble.hidden = true;
        bubble.className = 'story-bubble';
        bubble.textContent = '';
      }
    }

    setDot(idx);
    if (window.fightAudio && typeof window.fightAudio.setStoryScene === 'function') {
      window.fightAudio.setStoryScene(slide.audio);
    }
  }

  function showBlackCut() {
    clearTimeout(timer);
    timer = 0;
    atBlackCut = true;
    window.fightAudio?.stopStoryAudio?.();
    if (bubble) bubble.hidden = true;
    if (dots) dots.hidden = true;
    if (skipBtn) skipBtn.hidden = true;
    if (endEl) {
      endEl.hidden = false;
      endMenuBtn?.focus?.();
    }
  }

  function next() {
    if (!current || atBlackCut) return;
    const idx = slideIdx + 1;
    if (idx >= current.length) {
      if (currentCutToBlack) {
        showBlackCut();
        return;
      }
      finish();
      return;
    }
    slideIdx = idx;
    showSlide(idx);
    clearTimeout(timer);
    timer = setTimeout(() => next(), current[idx].ms);
  }

  function resetUi() {
    atBlackCut = false;
    if (endEl) endEl.hidden = true;
    if (dots) dots.hidden = false;
    if (skipBtn) skipBtn.hidden = false;
  }

  function finish() {
    clearTimeout(timer);
    timer = 0;
    window.fightAudio?.stopStoryAudio?.();
    resetUi();
    if (screen) screen.hidden = true;
    img?.removeAttribute('src');
    active = false;
    current = null;
    if (onDone) {
      const cb = onDone;
      onDone = null;
      cb();
    }
  }

  function stop() {
    clearTimeout(timer);
    timer = 0;
    window.fightAudio?.stopStoryAudio?.();
    resetUi();
    if (screen) screen.hidden = true;
    img?.removeAttribute('src');
    active = false;
    current = null;
    onDone = null;
  }

  function startSequence(slides, onDoneCb, cutToBlack = false) {
    current = slides;
    currentCutToBlack = cutToBlack;
    slideIdx = 0;
    resetUi();
    slides.forEach(s => { const pre = new Image(); pre.src = s.img; });
    onDone = onDoneCb;
    active = true;
    if (screen) screen.hidden = false;
    buildDots(slides.length);
    showSlide(0);
    clearTimeout(timer);
    timer = setTimeout(() => next(), slides[0].ms);
  }

  function play(heroId, onDoneCb) {
    const story = STORIES[heroId];
    if (!story) {
      onDoneCb?.();
      return;
    }
    startSequence(story, onDoneCb, false);
  }

  function playEnding(heroId, onDoneCb) {
    const ending = ENDINGS[heroId];
    if (!ending) {
      onDoneCb?.();
      return;
    }
    startSequence(ending.slides, onDoneCb, Boolean(ending.cutToBlack));
  }

  function handleKey(event) {
    if (!active) return false;
    if (atBlackCut) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
        event.preventDefault();
        finish();
      }
      return true;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      next();
      return true;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      finish();
      return true;
    }
    return true;
  }

  if (screen) {
    screen.addEventListener('click', (e) => {
      if (e.target === skipBtn || e.target === endMenuBtn) return;
      if (atBlackCut) return;
      next();
    });
  }
  if (skipBtn) {
    skipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      finish();
    });
  }
  if (endMenuBtn) {
    endMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      finish();
    });
  }

  return { hasStory, hasEnding, isActive, play, playEnding, stop, handleKey };
})();
