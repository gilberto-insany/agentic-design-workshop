import { plotter } from './plotter-art.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');

function observe(element, callback) {
  const observer = new IntersectionObserver(([entry]) => callback(entry.isIntersecting), { threshold: .15 });
  observer.observe(element);
  return observer;
}

function setupBench(bench) {
  const phases = [
    ['Lendo o briefing', 'Crie uma landing page a partir deste briefing.', 'O agente lê o objetivo, o público e as referências do projeto.'],
    ['Montando a primeira versão', 'Gere os assets e implemente a estrutura responsiva.', 'O agente combina direção de arte, assets e código na primeira versão.'],
    ['Preparando a revisão', 'Abra no navegador e refine hierarquia, contraste e estados.', 'Você confere a página e orienta os ajustes de acabamento.'],
  ];
  const art = bench.querySelector('#bench-art');
  art.innerHTML = plotter.svg;
  const carriage = art.querySelector('[data-carriage]');
  const prompt = bench.querySelector('[data-prompt-text]');
  const caption = bench.querySelector('[data-bench-caption]');
  const status = bench.querySelector('[data-build-status]');
  const tour = bench.querySelector('[data-bench-tour]');
  const buttons = Array.from(bench.querySelectorAll('[data-bench-step]'));
  const [axisX, axisY] = plotter.axis;
  let phase = 0;
  let position = plotter.stops[0];
  let age = 0;
  let lastFrame = 0;
  let animation = 0;
  let visible = false;
  let touring = !motion.matches;
  let restingUntil = 0;

  function drawPosition() {
    carriage.setAttribute('transform', `translate(${(position * axisX).toFixed(3)} ${(position * axisY).toFixed(3)})`);
  }

  function drawPrompt(text) {
    const typed = motion.matches || !touring ? text.length : Math.min(text.length, Math.floor(age * .036));
    if (prompt.textContent.length !== typed || !text.startsWith(prompt.textContent)) {
      prompt.textContent = text.slice(0, typed);
    }
    bench.classList.toggle('is-typing', typed < text.length);
  }

  function select(index, manual = false) {
    phase = index;
    age = manual ? 3500 : 0;
    if (manual) restingUntil = performance.now() + 6500;
    const [label, command, description] = phases[phase];
    art.dataset.stage = String(phase);
    caption.textContent = description;
    status.textContent = label;
    buttons.forEach((button, at) => button.setAttribute('aria-pressed', String(at === phase)));
    drawPrompt(command);
    if (motion.matches) {
      position = plotter.stops[phase];
      drawPosition();
    }
    requestTick();
  }

  function step(now) {
    animation = 0;
    const delta = lastFrame ? Math.min(now - lastFrame, 48) : 16;
    lastFrame = now;
    age += delta;
    const allowTour = touring && now > restingUntil && !bench.matches(':hover, :focus-within');
    if (allowTour && age > 5200) select((phase + 1) % phases.length);
    const target = plotter.stops[phase];
    position += (target - position) * (1 - Math.exp(-delta / 150));
    if (Math.abs(target - position) < .03) position = target;
    drawPosition();
    drawPrompt(phases[phase][1]);
    if (touring || position !== target) requestTick();
  }

  function requestTick() {
    if (visible && !motion.matches && !animation) animation = requestAnimationFrame(step);
  }

  function setTour(active) {
    touring = active;
    tour.hidden = motion.matches;
    tour.setAttribute('aria-pressed', String(active));
    tour.setAttribute('aria-label', active ? 'Pausar animação da bancada' : 'Reproduzir animação da bancada');
    tour.textContent = active ? 'Pausar' : 'Reproduzir';
    if (active) {
      age = 0;
      lastFrame = 0;
      requestTick();
    } else {
      drawPrompt(phases[phase][1]);
    }
  }

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(index, true));
    button.addEventListener('keydown', event => {
      const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (typeof direction !== 'number') return;
      event.preventDefault();
      const next = (index + direction + buttons.length) % buttons.length;
      select(next, true);
      buttons[next].focus();
    });
  });

  tour.addEventListener('click', () => setTour(!touring));
  motion.addEventListener('change', () => {
    cancelAnimationFrame(animation);
    animation = 0;
    setTour(!motion.matches);
    if (motion.matches) select(phase);
  });
  observe(bench, inView => {
    visible = inView;
    lastFrame = 0;
    if (inView) requestTick();
    else {
      cancelAnimationFrame(animation);
      animation = 0;
    }
  });
  setTour(touring);
}

function setupPlayer(player) {
  const duration = 15;
  const captions = [
    'Briefing · Defina público, objetivo e referências.',
    'Build · O agente organiza a página e implementa a primeira versão.',
    'Revisão · Confira a hierarquia, os estados e o acabamento no navegador.',
  ];
  const preview = player.querySelector('[data-preview]');
  const overlay = player.querySelector('[data-play]');
  const toggle = player.querySelector('[data-play-toggle]');
  const slider = player.querySelector('[data-player-progress]');
  const timeLabel = player.querySelector('[data-player-time]');
  const caption = player.querySelector('[data-player-caption]');
  let position = 0;
  let playing = false;
  let frame = 0;
  let previousTime = 0;

  function update() {
    const phase = Math.min(captions.length - 1, Math.floor(position / 5));
    const time = `0:${String(Math.floor(position)).padStart(2, '0')}`;
    preview.dataset.phase = String(phase);
    timeLabel.textContent = time;
    slider.value = String(position);
    slider.setAttribute('aria-valuetext', `${time} de 0:15 · ${captions[phase]}`);
    caption.textContent = captions[phase];
  }

  function setPlaying(active) {
    playing = active;
    overlay.hidden = active;
    toggle.setAttribute('aria-label', active ? 'Pausar demonstração' : 'Reproduzir demonstração');
    toggle.firstElementChild.textContent = active ? 'Ⅱ' : '▶';
    cancelAnimationFrame(frame);
    if (active) {
      if (position >= duration) position = 0;
      previousTime = performance.now();
      frame = requestAnimationFrame(step);
    }
    update();
  }

  function step(now) {
    position = Math.min(duration, position + Math.max(0, now - previousTime) / 1000);
    previousTime = now;
    if (position >= duration) setPlaying(false);
    else {
      update();
      frame = requestAnimationFrame(step);
    }
  }

  overlay.addEventListener('click', () => {
    setPlaying(true);
    toggle.focus({ preventScroll: true });
  });
  toggle.addEventListener('click', () => setPlaying(!playing));
  slider.addEventListener('input', () => {
    position = Number(slider.value);
    if (position >= duration) setPlaying(false);
    else update();
  });
  observe(player, visible => {
    if (!visible && playing) setPlaying(false);
  });
  update();
}

function setupCaseTabs() {
  const tabs = Array.from(document.querySelectorAll('.case-tabs [role="tab"]'));
  function selectTab(selectedTab) {
    for (const tab of tabs) {
      const active = tab === selectedTab;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const destination = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (typeof destination !== 'number') return;
      event.preventDefault();
      const nextTab = tabs[destination];
      selectTab(nextTab);
      nextTab.focus();
    });
  }
}

function setupTicket(ticket) {
  const dial = ticket.querySelector('.ticket-dial-frame');
  const wheel = dial.querySelector('[data-dial-wheel]');
  const trail = dial.querySelector('[data-dial-trail]');
  const button = ticket.querySelector('[data-spin]');
  const shades = [.14, .085, .045, .025];
  let angle = 0;
  let target = 0;
  let frame = 0;
  let drag;
  let introduced = false;

  function rosePoint(radius, radians) {
    return [140 + radius * Math.sin(radians), 140 - radius * Math.cos(radians)];
  }

  const svgNS = 'http://www.w3.org/2000/svg';
  for (let index = 0; index < 72; index += 1) {
    const radians = index * Math.PI / 36;
    const major = index % 6 === 0;
    const [x1, y1] = rosePoint(major ? 112 : 119, radians);
    const [x2, y2] = rosePoint(128, radians);
    const mark = document.createElementNS(svgNS, 'path');
    mark.setAttribute('d', `M ${x1} ${y1} L ${x2} ${y2}`);
    mark.setAttribute('class', index === 36 ? 'dial-tick dial-highlight' : major ? 'dial-tick dial-major' : 'dial-tick');
    wheel.append(mark);
    if (index % 12 !== 0) continue;
    const [x, y] = rosePoint(96, radians);
    const number = document.createElementNS(svgNS, 'text');
    number.setAttribute('x', String(x));
    number.setAttribute('y', String(y));
    number.setAttribute('text-anchor', 'middle');
    number.setAttribute('dominant-baseline', 'central');
    number.setAttribute('class', 'dial-number');
    number.textContent = `${index * 5}°`;
    wheel.append(number);
  }
  const afterImages = shades.map(() => {
    const imprint = wheel.cloneNode(true);
    imprint.removeAttribute('data-dial-wheel');
    trail.append(imprint);
    return imprint;
  });

  function draw(velocity = 0) {
    wheel.setAttribute('transform', `rotate(${angle} 140 140)`);
    afterImages.forEach((imprint, index) => {
      const strength = Math.min(Math.abs(velocity) / 9, 1);
      const advance = Math.max(-15, Math.min(15, velocity * .48));
      imprint.setAttribute('opacity', String(shades[index] * strength));
      imprint.setAttribute('transform', `rotate(${angle - (index + 1) * advance} 140 140)`);
    });
  }

  function spin(destination) {
    cancelAnimationFrame(frame);
    target = destination;
    if (motion.matches) {
      angle = target;
      draw();
      return;
    }
    const source = angle;
    let start;
    function turn(now) {
      start ??= now;
      const fraction = Math.min((now - start) / 910, 1);
      const previous = angle;
      angle = source + (destination - source) * (1 - (1 - fraction) ** 4);
      draw(fraction < 1 ? angle - previous : 0);
      if (fraction < 1) frame = requestAnimationFrame(turn);
    }
    frame = requestAnimationFrame(turn);
  }

  function pointerAngle(event) {
    const rect = dial.getBoundingClientRect();
    return Math.atan2(event.clientY - rect.y - rect.height / 2, event.clientX - rect.x - rect.width / 2) * 180 / Math.PI;
  }

  button.addEventListener('click', () => spin(target + 180));
  dial.addEventListener('pointerdown', event => {
    if (event.button !== 0 || motion.matches) return;
    cancelAnimationFrame(frame);
    drag = { id: event.pointerId, last: pointerAngle(event) };
    dial.setPointerCapture(event.pointerId);
  });
  dial.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const next = pointerAngle(event);
    const delta = ((next - drag.last + 540) % 360) - 180;
    drag.last = next;
    angle += delta;
    draw(delta);
  });
  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    spin(Math.round(angle / 180) * 180);
  }
  dial.addEventListener('pointerup', endDrag);
  dial.addEventListener('pointercancel', endDrag);
  observe(ticket, inView => {
    if (!inView || introduced) return;
    introduced = true;
    if (!motion.matches) spin(180);
  });
  motion.addEventListener('change', () => {
    if (motion.matches) spin(target);
  });
  draw();
}

setupBench(document.querySelector('[data-bench]'));
setupPlayer(document.querySelector('[data-player]'));
setupCaseTabs();
setupTicket(document.querySelector('[data-ticket]'));

const handoff = document.querySelector('[data-handoff]');
const handoffAnimations = handoff.querySelectorAll('animate, animateMotion');
if (!motion.matches && typeof handoffAnimations[0]?.beginElementAt === 'function') {
  const handoffEntrance = observe(handoff, inView => {
    if (!inView) return;
    if (!motion.matches) {
      handoffAnimations.forEach(animation => {
        const delay = Number(animation.parentElement.dataset.delay ?? 0);
        animation.beginElementAt(delay);
      });
    }
    handoffEntrance.disconnect();
  });
}

const closingNumber = document.querySelector('[data-closing-number]');
const closingRoll = closingNumber.querySelector('.closing-roll');
const closingType = closingRoll.querySelector('span');
function fitClosingNumber() {
  const width = closingType.offsetWidth;
  if (width) closingNumber.style.setProperty('--fit-number', String(closingRoll.clientWidth / width));
}
const closingSize = new ResizeObserver(fitClosingNumber);
closingSize.observe(closingRoll);
closingSize.observe(closingType);
fitClosingNumber();
const closingEntrance = observe(closingNumber, inView => {
  if (!inView) return;
  closingNumber.classList.add('is-in-view');
  closingEntrance.disconnect();
});
