import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const { all } = req.query;
      let query = supabase.from('wishes').select('*').order('created_at', { ascending: false });
      if (!all) {
        query = query.eq('approved', true);
      }
      const { data, error } = await query;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const { name, message, color } = req.body;
      if (!name || !message) {
        return res.status(400).json({ error: 'Name and message are required' });
      }
      // Simple spam filter check
      if (message.length < 3 || message.toLowerCase().includes('casino') || message.toLowerCase().includes('http')) {
        return res.status(400).json({ error: 'Message contains invalid characters or links' });
      }

      const { data, error } = await supabase
        .from('wishes')
        .insert({
          name: name.trim(),
          message: message.trim(),
          color: color || '#FEF08A',
          approved: true, // Default auto-approve for friendliness, admin can delete
          created_at: new Date().toISOString()
        })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, approved } = req.body;
      const { data, error } = await supabase
        .from('wishes')
        .update({ approved })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body;
      const { error } = await supabase
        .from('wishes')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Wishes API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
