const fs = require('fs');
const path = require('path');

function loadQuestions() {
  const questionsPath = path.join(process.cwd(), 'questions.json');
  const data = fs.readFileSync(questionsPath, 'utf8');
  return JSON.parse(data);
}

module.exports = (req, res) => {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const questions = loadQuestions();
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(questions));
  } catch (error) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Failed to load questions' }));
  }
};
