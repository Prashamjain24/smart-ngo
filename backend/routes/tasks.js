const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { classifyTask, calculateTrustScore } = require('../classifier');
const matchVolunteers = require('../matcher');
const supabase = require('../supabase');

async function getCoords(location) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location + ', Maharashtra, India')}&format=json&limit=1`, {
      headers: { 'User-Agent': 'SmartNGO/1.0' }
    });
    const data = await res.json();

    if (data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon)
      };
    }
  } catch (err) {
    console.log('Geocoding error:', err.message);
  }

  // ✅ ONLY FIX: fallback instead of null
  return { lat: 19.4256, lng: 72.8200 };
}

router.post('/', async (req, res) => {
  const { text, location, source } = req.body;
  if (!text || !location || !source) {
    return res.status(400).json({ error: 'text, location, and source are required' });
  }

  const { category, urgency } = classifyTask(text);
  const trustScore = source === 'AI' ? calculateTrustScore(text, location) : 100;
  const coords = await getCoords(location);

  const task = {
    id: uuidv4(),
    text, location, source,
    category, urgency,
    trust_score: trustScore,
    status: 'pending',
    lat: coords ? coords.lat : null,
    lng: coords ? coords.lng : null,
    created_at: new Date().toISOString()
  };

  const { error } = await supabase.from('tasks').insert([task]);
  if (error) return res.status(500).json({ error: error.message });

  res.status(201).json({ message: 'Task created', task });
});

router.get('/', async (req, res) => {
  const { data, error } = await supabase.from('tasks').select('*');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

router.patch('/:id/approve', async (req, res) => {
  const { error } = await supabase.from('tasks').update({ status: 'approved' }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ message: 'Task approved' });
});

router.patch('/:id/reject', async (req, res) => {
  const { error } = await supabase.from('tasks').update({ status: 'rejected' }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ message: 'Task rejected' });
});

router.patch('/:id/assign', async (req, res) => {
  const { volunteerId, volunteerName } = req.body;
  const { error } = await supabase.from('tasks')
    .update({ status: 'assigned', assigned_to: volunteerName })
    .eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ message: `Task assigned to ${volunteerName}` });
});

router.get('/:id/match', async (req, res) => {
  const { data: task, error: taskError } = await supabase.from('tasks').select('*').eq('id', req.params.id).single();
  if (taskError) return res.status(404).json({ error: 'Task not found' });

  const { data: volunteers } = await supabase.from('volunteers').select('*');
  const mappedVolunteers = volunteers.map(v => ({ ...v, skills: JSON.parse(v.skills) }));
  const matches = matchVolunteers(task, mappedVolunteers);
  res.json({ task: task.text, category: task.category, matches });
});

module.exports = { router };