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
  };

  let active = false;
  let current = null;
  let timer = 0;
  let onDone = null;

  const screen = document.getElementById('story-screen');
  const img = document.getElementById('story-img');
  const bubble = document.getElementById('story-bubble');
  const dots = document.getElementById('story-dots');
  const skipBtn = document.getElementById('story-skip');

  function hasStory(heroId) {
    return Boolean(STORIES[heroId]);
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
    // Reset animation class so previous slide's kb-* does not linger
    img.className = 'story-img';
    void img.offsetWidth;
    img.classList.add(slide.anim);

    if (bubble) {
      if (slide.bubble) {
        bubble.textContent = slide.bubble;
        bubble.hidden = false;
        bubble.classList.remove('story-pop');
        void bubble.offsetWidth;
        bubble.classList.add('story-pop');
      } else {
        bubble.hidden = true;
        bubble.textContent = '';
      }
    }

    setDot(idx);
    if (window.fightAudio && typeof window.fightAudio.setStoryScene === 'function') {
      window.fightAudio.setStoryScene(slide.audio);
    }
  }

  function next() {
    if (!current) return;
    const idx = (current._idx ?? 0) + 1;
    if (idx >= current.length) {
      finish();
      return;
    }
    current._idx = idx;
    showSlide(idx);
    clearTimeout(timer);
    timer = setTimeout(() => next(), current[idx].ms);
  }

  function finish() {
    clearTimeout(timer);
    if (window.fightAudio && typeof window.fightAudio.stopStoryAudio === 'function') {
      window.fightAudio.stopStoryAudio();
    }
    if (screen) screen.hidden = true;
    active = false;
    if (onDone) {
      const cb = onDone;
      onDone = null;
      cb();
    }
  }

  function stop() {
    clearTimeout(timer);
    if (window.fightAudio && typeof window.fightAudio.stopStoryAudio === 'function') {
      window.fightAudio.stopStoryAudio();
    }
    if (screen) screen.hidden = true;
    active = false;
    onDone = null;
  }

  function play(heroId, onDoneCb) {
    const story = STORIES[heroId];
    if (!story) {
      onDoneCb?.();
      return;
    }
    current = story;
    current._idx = 0;
    story.forEach(s => { const pre = new Image(); pre.src = s.img; });
    onDone = onDoneCb;
    active = true;
    if (screen) screen.hidden = false;
    buildDots(story.length);
    showSlide(0);
    clearTimeout(timer);
    timer = setTimeout(() => next(), story[0].ms);
  }

  function handleKey(event) {
    if (!active) return false;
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
      if (e.target === skipBtn) return;
      next();
    });
  }
  if (skipBtn) {
    skipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      finish();
    });
  }

  return { hasStory, isActive, play, stop, handleKey };
})();
