import requestHandler from '../server.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  req.url = '/api/stt';
  return requestHandler(req, res);
}
