import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { fileName, fileBase64, contentType } = req.body;
    if (!fileBase64) {
      return res.status(400).json({ error: 'No file payload provided' });
    }

    // Clean data URL prefix if present
    const base64Data = fileBase64.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    
    const safeName = `durgabari_${Date.now()}_${(fileName || 'image.jpg').replace(/[^a-zA-Z0-9.-]/g, '_')}`;

    // Try uploading to Supabase storage bucket 'photos' if available
    try {
      const { data, error } = await supabase.storage
        .from('photos')
        .upload(safeName, buffer, {
          contentType: contentType || 'image/jpeg',
          upsert: true
        });

      if (!error && data) {
        const { data: urlData } = supabase.storage.from('photos').getPublicUrl(safeName);
        return res.status(200).json({ url: urlData.publicUrl });
      }
    } catch (e) {
      console.warn('Storage bucket upload fallback:', e);
    }

    // Fallback: return data URL for immediate client usability
    const mime = contentType || 'image/jpeg';
    const fallbackUrl = `data:${mime};base64,${base64Data}`;
    return res.status(200).json({ url: fallbackUrl });
  } catch (err) {
    console.error('Upload API error:', err);
    return res.status(500).json({ error: err.message });
  }
}
