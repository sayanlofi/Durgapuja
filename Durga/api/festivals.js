import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('festivals')
        .select('*')
        .eq('is_next', true)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return res.status(200).json(data || {});
    }

    if (req.method === 'PUT') {
      const { id, name, tagline, date, target_date, venue, description, schedule, images } = req.body;
      let query = supabase.from('festivals');
      
      if (id) {
        const { data, error } = await query
          .update({ name, tagline, date, target_date, venue, description, schedule, images })
          .eq('id', id)
          .select()
          .single();
        if (error) throw error;
        return res.status(200).json(data);
      } else {
        const { data, error } = await query
          .insert({ name, tagline, date, target_date, venue, description, schedule, images, is_next: true })
          .select()
          .single();
        if (error) throw error;
        return res.status(201).json(data);
      }
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Festivals API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
