(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const city = el('live-q-city'), bearingText = el('live-q-bearing'), origin = el('live-q-origin');
  const locate = el('live-q-locate'), compass = el('live-q-compass'), status = el('live-q-status');
  const needle = el('live-q-needle'), face = el('live-q-face'), mode = el('live-q-mode');
  let target = Number(city.selectedOptions[0].value), locToken = 0, attempt = 0;
  let active = false, heading = null, timer, modeState = '', usedWebKit = false;
  const norm = a => (a % 360 + 360) % 360;
  const delta = (a, b) => norm(a - b + 180) - 180;
  function bearing(lat, lon) {
    const r = Math.PI / 180, a = lat*r, b = 21.4225*r, l = (39.8262-lon)*r;
    const x = Math.sin(l)*Math.cos(b), y = Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(l);
    return Math.hypot(x,y) < 1e-7 ? null : norm(Math.atan2(x,y)/r);
  }
  function message(text) { if (status.textContent !== text) status.textContent = text; }
  function draw() {
    if (target === null) {
      bearingText.textContent = '—';
      needle.setAttribute('visibility', 'hidden');
    } else {
      bearingText.textContent = norm(Math.round(target*10)/10).toFixed(1)+'°';
      needle.removeAttribute('visibility');
      needle.setAttribute('transform', 'rotate('+norm(target-(heading ?? 0))+' 150 150)');
    }
    face.setAttribute('transform','rotate('+norm(-(heading ?? 0))+' 150 150)');
    mode.textContent = heading === null ? 'Fixed diagram · north is up' : 'Live compass · top of phone is up';
  }
  function showCity() {
    ++locToken;
    locate.disabled = false;
    target = Number(city.selectedOptions[0].value);
    origin.textContent = city.selectedOptions[0].textContent+' city centre · clockwise from true north';
    el('live-q-location-status').textContent = '';
    draw();
  }
  city.addEventListener('change', showCity);
  locate.addEventListener('click', () => {
    const ls = el('live-q-location-status');
    if (!window.isSecureContext || !navigator.geolocation) {
      ls.textContent = 'Location is unavailable here. Choose a UAE city instead.'; return;
    }
    const id = ++locToken;
    locate.disabled = true;
    ls.textContent = 'Getting your location…';
    navigator.geolocation.getCurrentPosition(p => {
      if (id !== locToken) return;
      locate.disabled = false;
      const { latitude, longitude, accuracy } = p.coords;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        ls.textContent = 'No usable location received. Try again or choose a city.'; return;
      }
      target = bearing(latitude, longitude);
      city.value = '';
      origin.textContent = 'Your location · clockwise from true north';
      ls.textContent = target === null ? 'No single direction can be calculated at this location.' :
        accuracy > 5000 ? 'Your browser provided an approximate location. Enable precise location if available.' : 'Location used on this device only.';
      draw();
    }, e => {
      if (id !== locToken) return;
      locate.disabled = false;
      ls.textContent = e.code === 1 ? 'Location wasn’t shared. Allow it in browser settings or choose a UAE city.' : 'Couldn’t get a location. Try again or choose a UAE city.';
    }, {enableHighAccuracy:true, timeout:12000, maximumAge:0});
  });
  function pause(text) {
    heading = null;
    modeState = '';
    message(text);
    draw();
  }
  function staleAfter(ms, text) {
    clearTimeout(timer);
    timer = setTimeout(() => { if (active) pause(text); }, ms);
  }
  function read(e) {
    if (!active || document.hidden) return;
    const apple = Number.isFinite(e.webkitCompassHeading) && e.webkitCompassHeading >= 0;
    if (apple) usedWebKit = true;
    else if (usedWebKit || !(e.absolute === true || e.type === 'deviceorientationabsolute') || !Number.isFinite(e.alpha)) return;
    staleAfter(3500,'Compass readings stopped. Keep the phone flat or use the fixed bearing.');
    const portrait = Math.abs(screen.orientation?.angle ?? window.orientation ?? 0) === 0;
    if (!portrait || !Number.isFinite(e.beta) || !Number.isFinite(e.gamma) || Math.abs(e.beta) > 25 || Math.abs(e.gamma) > 25) {
      if (modeState !== 'tilt') {pause('Hold your phone flat, screen up, in portrait.'); modeState = 'tilt';}
      return;
    }
    if (apple && Number.isFinite(e.webkitCompassAccuracy) && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 25)) {
      if (modeState !== 'accuracy') {pause('Compass accuracy is low. Move away from metal and calibrate your phone.'); modeState = 'accuracy';}
      return;
    }
    const next = norm(apple ? e.webkitCompassHeading : 360-e.alpha);
    heading = heading === null ? next : norm(heading+delta(next,heading)*0.32);
    modeState = 'live';
    message('Live reading. Turn until the red needle points to the top marker.');
    draw();
  }
  function stop(info) {
    ++attempt;
    clearTimeout(timer);
    active = false;
    window.removeEventListener('deviceorientationabsolute', read);
    window.removeEventListener('deviceorientation', read);
    compass.textContent = 'Start live compass';
    compass.setAttribute('aria-pressed','false');
    pause(info);
  }
  compass.addEventListener('click', async () => {
    if (active) { stop('Live compass stopped. The fixed bearing still works.'); return; }
    const run = ++attempt;
    const Orientation = window.DeviceOrientationEvent;
    if (!window.isSecureContext || !Orientation) {
      message('Live compass unavailable in this browser. Use the fixed bearing.'); return;
    }
    compass.disabled = true;
    try {
      if (typeof Orientation.requestPermission === 'function' && await Orientation.requestPermission(true) !== 'granted') {
        message('Compass permission wasn’t granted. Use the fixed bearing.'); return;
      }
      if (run !== attempt || document.hidden) return;
      usedWebKit = false;
      active = true;
      compass.textContent = 'Stop live compass';
      compass.setAttribute('aria-pressed','true');
      message('Looking for a compass reading…');
      window.addEventListener('deviceorientationabsolute', read);
      window.addEventListener('deviceorientation', read);
      staleAfter(6500,'No compass signal. Open in your phone browser, or use the fixed bearing.');
    } catch {
      message('Couldn’t start the compass. Use the fixed bearing.');
    } finally { compass.disabled = false; }
  });
  document.addEventListener('visibilitychange', () => {if (document.hidden && active) stop('Live compass paused. Tap Start to resume.');});
  window.addEventListener('pagehide', () => { if (active) stop('Live compass paused. Tap Start to resume.'); });
  showCity();
  el('live-q-actions').hidden = false;
})();
