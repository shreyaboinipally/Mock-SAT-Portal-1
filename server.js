// Simple HTTP server for the Mock SAT Portal
//
// This server exposes two API endpoints:
//  - GET /api/questions: returns the list of mock SAT questions
//  - POST /api/submit: accepts a JSON object of answers keyed by
//    question ID and returns a breakdown of performance by section.
//
// It also serves the static assets for the client from the `public`
// directory. No external dependencies (e.g. Express) are used so
// that the project can be installed and run in a restricted
// environment without access to npm.

const http = require('http');
const fs = require('fs');
const path = require('path');

// Load questions from the JSON file once at startup.  Each question
// object contains an id, section name, question text, an array of
// answer options and the index of the correct option.  See
// questions.json for sample content.
const questionsPath = path.join(__dirname, 'questions.json');
let questions = [];
try {
  const data = fs.readFileSync(questionsPath, 'utf8');
  questions = JSON.parse(data);
} catch (err) {
  console.error('Failed to load questions.json', err);
}

// Minimal content-type lookup table for static assets
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // Handle API for fetching questions
  if (pathname === '/api/questions' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(questions));
    return;
  }

  // Handle API for submitting answers
  if (pathname === '/api/submit' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const answers = JSON.parse(body || '{}');
        const results = { sections: {} };
        // Compute score per section
        questions.forEach(q => {
          const sectionName = q.section;
          if (!results.sections[sectionName]) {
            results.sections[sectionName] = { total: 0, correct: 0 };
          }
          results.sections[sectionName].total += 1;
          if (answers[q.id] !== undefined && parseInt(answers[q.id], 10) === q.correct) {
            results.sections[sectionName].correct += 1;
          }
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(results));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON in request body' }));
      }
    });
    return;
  }

  // Serve static files from the public directory
  // Default to index.html for the root path
  let filePath = path.join(__dirname, 'public');
  if (pathname === '/' || pathname === '') {
    filePath = path.join(filePath, 'index.html');
  } else {
    filePath = path.join(filePath, pathname);
  }
  // Normalize the path to prevent directory traversal attacks
  filePath = path.normalize(filePath);

  fs.readFile(filePath, (err, content) => {
    if (err) {
      // Attempt to serve 404 page if available
      const notFoundPath = path.join(__dirname, 'public', '404.html');
      fs.readFile(notFoundPath, (errNotFound, notFoundContent) => {
        res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/html' });
        if (!errNotFound) {
          res.end(notFoundContent);
        } else {
          res.end('<h1>Not Found</h1>');
        }
      });
    } else {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = mimeTypes[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Mock SAT Portal server running at http://localhost:${PORT}`);
});