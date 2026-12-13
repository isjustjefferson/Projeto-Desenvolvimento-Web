import { Server } from 'node:net';

// O bootstrap da aplicação aceita uma porta. Nos testes, mantenha a escuta em loopback.
const listen = Server.prototype.listen;
Server.prototype.listen = function (porta, ...args) {
  if (/^\d+$/.test(String(porta)) && typeof args[0] !== 'string') {
    return listen.call(this, Number(porta), '127.0.0.1', ...args);
  }
  return listen.call(this, porta, ...args);
};
