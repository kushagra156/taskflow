const http = require('http');
const app = require('./app');
const { port } = require('./config');
const { initSockets } = require('./sockets');

const server = http.createServer(app);
initSockets(server);

server.listen(port, () => console.log(`TaskFlow API listening on :${port}`));
