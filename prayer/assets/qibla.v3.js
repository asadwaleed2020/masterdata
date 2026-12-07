(() => {
  'use strict';
  const el = id => document.getElementById('live-q-'+id);
  const start = el('start'), dial = el('dial'), status = el('status');
  const face = el('face'), needle = el('needle'), marker = el('marker');
  let active = false, session = 0, target = null, heading = null, latest = false, usingApple = false, timer;
  const norm = a => (a % 360 + 360) % 360;
  const delta = (a,b) => norm(a-b+180)-180;
  function bearing(lat, lon) {
    const r = Math.PI/180, a = lat*r, b = 21.4225*r, l = (39.8262-lon)*r;
    const x = Math.sin(l)*Math.cos(b), y = Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(l);
    return Math.hypot(x,y) < 1e-7 ? null : norm(Math.atan2(x,y)/r);
  }
  function tell(message) { if (status.textContent !== message) status.textContent = message; }
  function paint() {
    const live = active && target !== null && latest && heading !== null;
    dial.toggleAttribute('data-live',live);
    if (!live) {
      dial.removeAttribute('data-aligned');
      face.removeAttribute('transform');
      el('badge').textContent = active ? 'Waiting for a reading' : 'Compass off';
      return;
    }
    const angle = delta(target,heading), r = angle*Math.PI/180;
    const aligned = Math.abs(angle) <= (dial.hasAttribute('data-aligned') ? 8 : 5);
    face.setAttribute('transform','rotate('+(-heading)+' 150 150)');
    needle.setAttribute('transform','rotate('+angle+' 150 150)');
    marker.setAttribute('transform','translate('+(150+86*Math.sin(r))+' '+(150-86*Math.cos(r))+')');
    dial.toggleAttribute('data-aligned',aligned);
    const badge = aligned ? 'Approximately aligned' : 'Live compass';
    if (el('badge').textContent !== badge) el('badge').textContent = badge;
    tell(aligned ? 'Approximately aligned with Qibla.' : 'Turn until the Kaaba icon meets the top marker.');
  }
  function stale(ms, callback) { clearTimeout(timer); timer = setTimeout(callback, ms); }
  function read(e) {
    if (!active || document.hidden) return;
    const apple = Number.isFinite(e.webkitCompassHeading) && e.webkitCompassHeading >= 0;
    if (apple) usingApple = true;
    else if (usingApple || !(e.absolute === true || e.type === 'deviceorientationabsolute') || !Number.isFinite(e.alpha)) return;
    stale(4000, () => stop('Compass signal stopped. Tap Start to try again.'));
    if (Math.abs(screen.orientation?.angle ?? window.orientation ?? 0) !== 0 ||
        !Number.isFinite(e.beta) || !Number.isFinite(e.gamma) || Math.abs(e.beta)>25 || Math.abs(e.gamma)>25) {
      heading = null; latest = false; paint(); tell('Hold your phone flat, screen up, in portrait.'); return;
    }
    if (apple && Number.isFinite(e.webkitCompassAccuracy) && (e.webkitCompassAccuracy<0 || e.webkitCompassAccuracy>25)) {
      heading = null; latest = false; paint(); tell('Compass accuracy is low. Move away from metal and calibrate your phone.'); return;
    }
    const next = norm(apple ? e.webkitCompassHeading : 360-e.alpha);
    heading = heading === null ? next : norm(heading+delta(next,heading)*0.38);
    latest = true;
    paint();
  }
  function stop(info) {
    ++session;
    active = false; latest = false; target = null; heading = null; usingApple = false;
    clearTimeout(timer);
    window.removeEventListener('deviceorientationabsolute',read);
    window.removeEventListener('deviceorientation',read);
    start.textContent = 'Start live Qibla';
    start.setAttribute('aria-pressed','false');
    paint(); tell(info);
  }
  start.addEventListener('click', () => {
    if (active) { stop('Live compass stopped.'); return; }
    const Orientation = window.DeviceOrientationEvent;
    if (!window.isSecureContext || !Orientation || !navigator.geolocation) {
      tell('Live Qibla needs location and a compass sensor. Open this page in your phone’s browser.'); return;
    }
    const run = ++session;
    active = true;
    start.textContent = 'Stop compass';
    start.setAttribute('aria-pressed','true');
    paint();
    tell('Waiting for your location and compass…');
    // Ask for motion from the button gesture. Ask for location after the motion prompt.
    let permission;
    try { permission = typeof Orientation.requestPermission === 'function' ? Orientation.requestPermission(true) : 'granted'; }
    catch { stop('Couldn’t start the compass. Open this page in your phone’s browser and try again.'); return; }
    Promise.resolve(permission).then(result => {
      if (run !== session) return;
      if (result !== 'granted') { stop('Compass access wasn’t granted. Allow motion or orientation in your browser settings.'); return; }
      navigator.geolocation.getCurrentPosition(({coords}) => {
        if (run !== session) return;
        if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
          stop('No usable location received. Tap Start to try again.'); return;
        }
        target = bearing(coords.latitude,coords.longitude);
        if (target === null) { stop('A single Qibla direction can’t be calculated at this location.'); return; }
        if (Number.isFinite(coords.accuracy) && coords.accuracy > 5000) {
          stop('Your location is too approximate. Enable precise location and try again.'); return;
        }
        tell('Finding your compass heading…');
        window.addEventListener('deviceorientationabsolute',read);
        window.addEventListener('deviceorientation',read);
        // A missing or relative-only sensor must never draw a needle.
        stale(7000, () => stop('No live compass signal. Try your phone’s browser or a device with a compass sensor.'));
      }, error => {
        if (run !== session) return;
        stop(error.code === 1 ? 'Location wasn’t shared. Allow it in your browser settings and try again.' :
          'Couldn’t get your location. Tap Start to try again.');
      }, {enableHighAccuracy:true,timeout:12000,maximumAge:0});
    }).catch(() => {
      if (run === session) stop('Couldn’t start the live compass. Try again in your phone’s browser.');
    });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && active) stop('Compass paused. Tap Start to resume.'); });
  window.addEventListener('pagehide', () => { if (active) stop('Compass paused. Tap Start to resume.'); });
  start.hidden = false;
})();
