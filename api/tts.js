import requestHandler from '../server.js';

export default async function handler(req, res) {
  const qsIdx = req.url ? req.url.indexOf('?') : -1;
  const qs = qsIdx >= 0 ? req.url.slice(qsIdx) : '';
  req.url = `/api/tts${qs}`;
  return requestHandler(req, res);
}
