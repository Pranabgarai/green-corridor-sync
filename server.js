const express = require('express'), http = require('http'), os = require('os'), path = require('path');
const { Server } = require('socket.io');
const app = express(), server = http.createServer(app), io = new Server(server);
app.use(express.static(path.join(__dirname, 'public')));

const drivers = new Map(), trips = new Map(); // keyed by ambId
let dash = null;
const clean = (s, n = 24) => String(s ?? '').replace(/[<>&"']/g, '').trim().slice(0, n);
const fleet = () => io.emit('fleet', { drivers: [...drivers.values()] });

io.on('connection', socket => {
  const mine = () => drivers.get(socket.data.ambId)?.socketId === socket.id && socket.data.ambId;
  const fromDash = () => socket.id === dash;

  socket.on('dashboard_join', () => {
    dash = socket.id;
    socket.emit('state', { drivers: [...drivers.values()], trips: [...trips.values()] });
  });
  socket.on('register_driver', (d = {}, ack = () => {}) => {
    const ambId = clean(d.ambId, 16).toUpperCase(), driverName = clean(d.driverName);
    if (!ambId || !driverName) return ack({ error: 'Enter both name and ambulance ID.' });
    const old = drivers.get(ambId);
    if (old && old.driverName !== driverName && io.sockets.sockets.has(old.socketId))
      return ack({ error: ambId + ' is already in use by another driver.' });
    socket.data.ambId = ambId; socket.join(ambId);
    drivers.set(ambId, { driverName, ambId, socketId: socket.id });
    ack({ driverName, ambId, trip: trips.get(ambId) || null });
    io.emit('driver_registered', { driverName, ambId }); fleet();
  });
  socket.on('unregister_driver', () => {
    const id = mine(); if (!id) return;
    drivers.delete(id); trips.delete(id); socket.leave(id);
    io.emit('driver_removed', { ambId: id }); fleet();
  });
  socket.on('start_emergency', (d = {}, ack = () => {}) => {
    const id = mine();
    if (!id) return ack({ error: 'Please register again.' });
    if (![0, 1, 2, 3].includes(d.hospitalId)) return ack({ error: 'Choose a hospital.' });
    const trip = { ambId: id, driverName: drivers.get(id).driverName, hospitalId: d.hospitalId,
      hospitalName: clean(d.hospitalName, 40), priority: d.priority === 'CRITICAL' ? 'CRITICAL' : 'MODERATE' };
    trips.set(id, trip); io.emit('start_emergency', trip);
    ack({ trip, controlOnline: io.sockets.sockets.has(dash) });
  });
  socket.on('telemetry_update', (t = {}) => {
    if (fromDash() && trips.has(t.ambId)) io.to(t.ambId).emit('telemetry_update', t);
  });
  socket.on('ambulance_reached', (t = {}) => {
    if (fromDash() && trips.delete(t.ambId)) io.to(t.ambId).emit('ambulance_reached', t);
  });
  socket.on('roadblock_toggled', d => { if (fromDash()) io.emit('roadblock_toggled', d); });
  socket.on('reset_all', () => { if (fromDash()) { trips.clear(); io.emit('reset_all'); } });
  socket.on('disconnect', () => {
    const id = mine(); if (id && !trips.has(id)) { drivers.delete(id); io.emit('driver_removed', { ambId: id }); fleet(); }
  });
});

server.listen(3000, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(n => n.family === 'IPv4' && !n.internal);
  console.log('Central Control Center: http://localhost:3000');
  (ips.length ? ips : [{ address: 'localhost' }]).forEach(n => console.log(`Driver App (Mobile): http://${n.address}:3000/driver.html`));
});
