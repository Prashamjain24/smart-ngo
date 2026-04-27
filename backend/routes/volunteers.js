const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const supabase = require('../supabase');

async function getCoords(location) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location + ', Maharashtra, India')}&format=json&limit=1`, {
      headers: { 'User-Agent': 'SmartNGO/1.0' }
    });
    const data = await res.json();
    if (data.length > 0) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    }
  } catch (err) {
    console.log('Geocoding error:', err.message);
  }
  return null;
}

router.post('/', async (req, res) => {
  const { name, skills, location, availability } = req.body;
  if (!name || !skills || !location) {
    return res.status(400).json({ error: 'name, skills, and location are required' });
  }

  const coords = await getCoords(location);

  const volunteer = {
    id: uuidv4(),
    name,
    skills: JSON.stringify(skills),
    location,
    availability: availability !== undefined ? availability : true,
    lat: coords ? coords.lat : null,
    lng: coords ? coords.lng : null,
    created_at: new Date().toISOString()
  };

  const { error } = await supabase.from('volunteers').insert([volunteer]);
  if (error) return res.status(500).json({ error: error.message });

  res.status(201).json({ message: 'Volunteer created', volunteer });
});

router.get('/', async (req, res) => {
  const { data, error } = await supabase.from('volunteers').select('*');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

module.exports = router;