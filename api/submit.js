const fs = require('fs');
const path = require('path');

function loadQuestions() {
  const questionsPath = path.join(process.cwd(), 'questions.json');
  const data = fs.readFileSync(questionsPath, 'utf8');
  return JSON.parse(data);
}

function parseBody(req) {
  if (typeof req.body === 'object' && req.body !== null) {
    return Promise.resolve(req.body);
  }

  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const questions = loadQuestions();
    const answers = await parseBody(req);
    const results = { sections: {} };

    questions.forEach(question => {
      const sectionName = question.section;
      if (!results.sections[sectionName]) {
        results.sections[sectionName] = { total: 0, correct: 0 };
      }
      results.sections[sectionName].total += 1;
      if (
        answers[question.id] !== undefined &&
        parseInt(answers[question.id], 10) === question.correct
      ) {
        results.sections[sectionName].correct += 1;
      }
    });

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(results));
  } catch (error) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Invalid request body' }));
  }
};
