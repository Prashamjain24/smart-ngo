function classifyTask(text) {
  const t = text.toLowerCase();

  // Category detection
  let category = 'other';
  if (t.includes('water') || t.includes('flood') || t.includes('pipe') || t.includes('drainage')) {
    category = 'water';
  } else if (t.includes('medical') || t.includes('hospital') || t.includes('injured') || t.includes('sick') || t.includes('ambulance')) {
    category = 'medical';
  } else if (t.includes('food') || t.includes('hungry') || t.includes('starvation') || t.includes('ration')) {
    category = 'food';
  } else if (t.includes('electricity') || t.includes('power') || t.includes('light') || t.includes('electric')) {
    category = 'electricity';
  }

  // Urgency detection
  let urgency = 'low';
  if (t.includes('emergency') || t.includes('critical') || t.includes('immediately') || t.includes('dying') || t.includes('flood') || t.includes('injured')) {
    urgency = 'high';
  } else if (t.includes('urgent') || t.includes('soon') || t.includes('broken') || t.includes('no water') || t.includes('no power')) {
    urgency = 'medium';
  }

  return { category, urgency };
}

function calculateTrustScore(text, location) {
  let score = 20; // base score

  // Long detailed text = more trustworthy
  if (text.length > 50) score += 30;

  // Location is specific
  if (location && location.length > 3) score += 30;

  // Contains urgency keywords
  const t = text.toLowerCase();
  if (t.includes('emergency') || t.includes('urgent') || t.includes('critical') || t.includes('immediately')) {
    score += 20;
  }

  return Math.min(score, 100); // cap at 100
}

module.exports = { classifyTask, calculateTrustScore };