// Vercel serverless function: create Midtrans Snap token (sandbox)
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    res.status(500).json({ error: 'MIDTRANS_SERVER_KEY belum diset di environment server.' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { orderCode, totalAmount, customerName, items } = body;

    if (!orderCode || !totalAmount || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Payload tidak lengkap (orderCode, totalAmount, items).' });
      return;
    }

    const isProduction = String(process.env.MIDTRANS_IS_PRODUCTION || 'false') === 'true';
    const baseUrl = isProduction
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

    const auth = Buffer.from(`${serverKey}:`).toString('base64');
    const payload = {
      transaction_details: {
        order_id: orderCode,
        gross_amount: Number(totalAmount),
      },
      customer_details: {
        first_name: String(customerName || 'Pasien RS Umbrella').substring(0, 50),
      },
      item_details: items.map((it) => ({
        id: String(it.id || 'item').substring(0, 50),
        price: Number(it.price || 0),
        quantity: Number(it.quantity || 1),
        name: String(it.name || 'Produk').substring(0, 50),
      })),
      credit_card: { secure: true },
    };

    const mtRes = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Basic ${auth}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await mtRes.json();
    if (!mtRes.ok) {
      res.status(mtRes.status).json({ error: data?.error_messages?.join(', ') || data?.message || 'Midtrans error', detail: data });
      return;
    }

    res.status(200).json({ token: data.token, redirect_url: data.redirect_url });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Internal server error' });
  }
}
