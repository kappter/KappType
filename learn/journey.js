(() => {
  'use strict';
  const stages = Array.from(document.querySelectorAll('[data-index]'));
  const tabs = Array.from(document.querySelectorAll('[data-scene]'));
  const play = document.getElementById('play');
  const previous = document.getElementById('previous-scene');
  const next = document.getElementById('next-scene');
  const counter = document.getElementById('journey-counter');
  const progress = document.getElementById('journey-progress');
  const names = ['Collection', 'Recognize', 'Practice', 'Recall', 'Discover', 'Assessment'];
  const duration = 5200;
  let index = 0, elapsed = 0, playing = false, last = 0, frame = 0;
  function paint() {
    progress.style.transform = 'scaleX(' + ((index + elapsed / duration) / stages.length) + ')';
  }
  function show(i) {
    index = Math.max(0, Math.min(stages.length - 1, i)); elapsed = 0;
    stages.forEach((stage,n) => {stage.hidden = n !== index;});
    tabs.forEach((tab,n) => {
      if(n === index) tab.setAttribute('aria-current','step'); else tab.removeAttribute('aria-current');
      tab.classList.toggle('is-complete',n < index);
    });
    previous.disabled = index === 0;
    next.disabled = index === stages.length - 1;
    counter.textContent = names[index] + ' · ' + (index+1) + ' of ' + stages.length;
    paint();
  }
  function pause() {
    playing = false; cancelAnimationFrame(frame);
    play.textContent = index === stages.length-1 && elapsed >= duration ? 'Replay walkthrough' : 'Play walkthrough';
  }
  function tick(time) {
    if(!playing)return;
    elapsed += Math.min(100, time - last); last = time;
    if(elapsed >= duration) {
      if(index === stages.length - 1) {elapsed = duration;paint();pause();return;}
      show(index+1);
    }
    paint();frame = requestAnimationFrame(tick);
  }
  function start() {
    if(playing){pause();return;}
    if(index === stages.length-1 && elapsed >= duration) show(0);
    playing = true;last = performance.now();play.textContent='Pause walkthrough';frame = requestAnimationFrame(tick);
  }
  play.onclick = start;
  previous.onclick = () => {pause();show(index-1);};
  next.onclick = () => {pause();show(index+1);};
  tabs.forEach((tab,n) => tab.onclick = () => {pause();show(n);});
  document.addEventListener('visibilitychange', () => {if(document.hidden)pause();});
  show(0);
})();
