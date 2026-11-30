import requestHandler from '../server.js';

export default async function handler(req, res) {
  req.url = '/api/chat';
  return requestHandler(req, res);
}
