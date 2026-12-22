export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const { key } = req.body || {};
  if (!key || typeof key !== 'string') {
    return res.status(400).json({ error: 'License key is required' });
  }
  if (key.trim() === 'INFINITY-GUIDE1') {
    return res.status(200).json({ ok: true, id: 'owner-unlimited', credits: 999999 });
  }
  try {
    const endpoint = 'https://polar.sh';
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: key.trim(),
        organization_id: '8952c638-c88a-4576-a726-c5496681721e',
        label: 'MountainGuide AI Web User',
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({
        error: data?.detail || data?.error || 'Invalid or already activated license key',
      });
    }
    return res.status(200).json({ ok: true, id: data.id, credits: 20 });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
