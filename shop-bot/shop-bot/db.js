const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');

function filePath(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

function read(name) {
  const p = filePath(name);
  if (!fs.existsSync(p)) return null;
  const raw = fs.readFileSync(p, 'utf8').trim();
  if (!raw) return name === 'config' ? {} : (name === 'open_tickets' ? {} : []);
  return JSON.parse(raw);
}

function write(name, data) {
  const p = filePath(name);
  fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = {
  getConfig: () => read('config'),
  saveConfig: (data) => write('config', data),

  getProducts: () => read('products'),
  saveProducts: (data) => write('products', data),

  getRanks: () => read('ranks'),
  saveRanks: (data) => write('ranks', data),

  getOrders: () => read('orders'),
  saveOrders: (data) => write('orders', data),

  getOpenTickets: () => read('open_tickets'),
  saveOpenTickets: (data) => write('open_tickets', data),
};
