require('dotenv').config(); // ✅ MUST be first

const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const Groq = require('groq-sdk');
const app = express();

app.use(cors({
  origin: "*"
})); // ✅ FIXED for deployment

app.use(express.json());

const { router: taskRoutes } = require('./routes/tasks');
const volunteerRoutes = require('./routes/volunteers');
const { classifyTask, calculateTrustScore } = require('./classifier');
const supabase = require('./supabase');
const { volunteers: seedVolunteers, tasks: seedTasks } = require('./seedData');

app.use('/api/tasks', taskRoutes);
app.use('/api/volunteers', volunteerRoutes);

app.get('/', (req, res) => res.send('Smart NGO API running'));

const GROQ_API_KEY = process.env.GROQ_API_KEY;

// ✅ FIXED: safe initialization (no crash on deploy)
if (!GROQ_API_KEY) {
  console.warn("⚠️ GROQ_API_KEY missing in environment variables");
}

const groq = new Groq({
  apiKey: GROQ_API_KEY,
});

app.post('/api/chat', async (req, res) => {
  const { message, context } = req.body;
  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: context },
        { role: 'user', content: message }
      ],
      max_tokens: 500
    });

    const reply = completion.choices[0].message.content;
    res.json({ reply });

  } catch (err) {
    console.log('Groq error:', err.message);
    res.status(500).json({ reply: 'Sorry, I could not process that.' });
  }
});

async function loadSeedData() {
  const { data: existingVolunteers } = await supabase.from('volunteers').select('id');

  if (existingVolunteers && existingVolunteers.length > 0) {
    console.log('Data already exists, skipping seed.');
    return;
  }

  const volunteers = seedVolunteers.map(v => ({
    id: uuidv4(),
    name: v.name,
    skills: JSON.stringify(v.skills),
    location: v.location,
    availability: true,
    created_at: new Date().toISOString()
  }));

  const { error: vError } = await supabase.from('volunteers').insert(volunteers);
  if (vError) console.log('Volunteer seed error:', vError.message);

  const tasks = seedTasks.map(t => {
    const { category, urgency } = classifyTask(t.text);
    const trustScore = t.source === 'AI' ? calculateTrustScore(t.text, t.location) : 100;

    return {
      id: uuidv4(),
      text: t.text,
      location: t.location,
      source: t.source,
      category,
      urgency,
      trust_score: trustScore,
      status: 'pending',
      created_at: new Date().toISOString()
    };
  });

  const { error: tError } = await supabase.from('tasks').insert(tasks);
  if (tError) console.log('Task seed error:', tError.message);

  console.log('Seed data loaded: 50 volunteers, 15 tasks');
}

loadSeedData();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});