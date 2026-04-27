function matchVolunteers(task, volunteers) {
  const available = volunteers.filter(v => v.availability === true);

  const scored = available.map(v => {
    let score = 0;
    let reasons = [];

    // Priority 1: Skill match
    if (v.skills.includes(task.category)) {
      score += 50;
      reasons.push('Skill matches task category');
    }

    // Priority 2: Location match
    if (v.location.toLowerCase() === task.location.toLowerCase()) {
      score += 30;
      reasons.push('Same location as task');
    } else if (v.location.toLowerCase().includes(task.location.split(' ')[0].toLowerCase())) {
      score += 15;
      reasons.push('Nearby location');
    }

    // Priority 3: Availability bonus
    score += 20;
    reasons.push('Volunteer is available');

    return { volunteer: v, score, reasons };
  });

  // Sort by score descending, return top 3
  const top3 = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return top3;
}

module.exports = matchVolunteers;