import requestHandler from '../server.js';

export default async function handler(req, res) {
  req.url = '/api/health';
  return requestHandler(req, res);
}
