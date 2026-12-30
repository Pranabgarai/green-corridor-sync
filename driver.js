const HOSPITALS = ['City General', 'Apollo Care', 'Metro Trauma', 'Sunrise Clinic'];
let me = null, hospital = null, priority = 'CRITICAL', audio = null, osc = null, timer = null;
try { me = JSON.parse(localStorage.getItem('gc_driver')); } catch {}
const show = id => ['register', 'console', 'trip'].forEach(s => $(s).hidden = s !== id);
const msg = m => $('msg').textContent = m || '';
const profile = () => $('profile').textContent = `${me.driverName} • ${me.ambId} (Registered ✅)`;

function register(d) {
  socket.emit('register_driver', d, res => {
    if (res.error) { show('register'); return msg(res.error); }
    me = { driverName: res.driverName, ambId: res.ambId };
    try { localStorage.setItem('gc_driver', JSON.stringify(me)); } catch {}
    profile(); msg();
    if (res.trip) startView(res.trip); else { stopSiren(); show('console'); }
  });
}
onLink(() => { $('net').textContent = '🟢 Connected'; if (me) register(me); else show('register'); },
  () => $('net').textContent = '🔴 Reconnecting…');
$('regBtn').onclick = () => register({ driverName: $('name').value, ambId: $('amb').value });
$('switch').onclick = () => { socket.emit('unregister_driver'); me = null; try { localStorage.removeItem('gc_driver'); } catch {} show('register'); };

HOSPITALS.forEach((h, i) => {
  const b = document.createElement('button'); b.textContent = '🏥 ' + h;
  b.onclick = () => { hospital = i; [...$('hospitals').children].forEach(x => x.classList.toggle('on', x === b)); msg(); };
  $('hospitals').append(b);
});
document.querySelectorAll('.pri').forEach(b => b.onclick = () => {
  priority = b.dataset.p; document.querySelectorAll('.pri').forEach(x => x.classList.toggle('on', x === b));
});
$('start').onclick = () => {
  if (hospital === null) return msg('Choose a hospital first.');
  socket.emit('start_emergency', { ...me, hospitalId: hospital, hospitalName: HOSPITALS[hospital], priority }, res => {
    if (res.error) return msg(res.error);
    startView(res.trip);
    if (!res.controlOnline) msg('Control center is offline. Open it on the laptop.');
  });
};
function startView(t) {
  show('trip'); msg(); $('modal').hidden = true;
  $('dest').textContent = t.hospitalName;
  ['signal', 'eta', 'speed', 'saved'].forEach(i => $(i).textContent = '-');
  $('cleared').textContent = 0; $('bar').style.width = '0';
}
socket.on('telemetry_update', t => {
  if (t.ambId !== me?.ambId) return;
  msg();
  $('status').textContent = t.status;
  $('signal').textContent = t.nextSignalColor === 'GREEN' ? 'GREEN ✅' : 'RED ⛔';
  $('eta').textContent = t.eta + ' s'; $('speed').textContent = t.speed + ' km/h';
  $('cleared').textContent = t.signalsCleared; $('saved').textContent = '+' + t.timeSaved + '%';
  $('bar').style.width = t.progress + '%';
});
socket.on('ambulance_reached', t => {
  stopSiren(); $('bar').style.width = '100%';
  $('summary').textContent = `${$('dest').textContent}: ${t.signalsCleared} signals cleared, +${t.timeSaved}% time saved (simulated estimate).`;
  $('modal').hidden = false;
  navigator.vibrate?.(200);
});
$('again').onclick = () => { $('modal').hidden = true; show('console'); };
socket.on('reset_all', () => { stopSiren(); $('modal').hidden = true; if (me) { show('console'); msg('Control center reset the simulation.'); } });

function stopSiren() { clearInterval(timer); osc?.stop(); osc = null; $('siren').textContent = 'Siren: off'; }
$('siren').onclick = () => {
  if (osc) return stopSiren();
  audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
  const gain = audio.createGain(); gain.gain.value = 0.08; gain.connect(audio.destination);
  osc = audio.createOscillator(); osc.connect(gain); osc.frequency.value = 650; osc.start();
  let high = false;
  timer = setInterval(() => osc.frequency.linearRampToValueAtTime((high = !high) ? 950 : 650, audio.currentTime + 0.45), 500);
  $('siren').textContent = 'Siren: on';
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
