const socket = io();
const $ = id => document.getElementById(id);
function onLink(up, down) { socket.on('connect', up); socket.on('disconnect', down || (() => {})); }
