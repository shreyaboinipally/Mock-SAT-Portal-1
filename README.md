# Mock SAT Assessment Portal

This project implements a very simple, self‑contained mock SAT assessment portal.  It delivers a timed, two‑section test experience (Reading & Writing and Math) along with a results breakdown by section.  The portal can be run locally without external dependencies, making it easy to evaluate or extend in environments without internet access.

## Running the project

To start the portal you will need Node.js installed (the server uses only the built‑in `http` module and does not require any packages from npm).  Clone or download this repository and run the server:

```sh
cd mock-sat-portal
node server.js
```

Then open your browser to [http://localhost:3000](http://localhost:3000).  You will see a landing page with a description of the assessment and a button to begin.  Once you start, the timer for the first section begins counting down.  Answer each question and click **Next**; at the end of a section the portal automatically moves to the next one.  When all sections have been completed (or their time has expired) you will see a simple results screen summarising how many questions you answered correctly in each section.

## Architecture

### Back‑end

The back‑end is implemented in **plain Node.js** without any third‑party libraries.  An HTTP server listens on port 3000 and exposes two endpoints:

| Endpoint | Method | Purpose |
|---------|--------|---------|
| `/api/questions` | `GET` | Returns the list of questions in JSON format.  The questions are loaded from `questions.json` at startup. |
| `/api/submit` | `POST` | Accepts a JSON body mapping question IDs to selected option indices.  It computes how many questions were answered correctly per section and returns a breakdown. |

All other requests are served as static files from the `public` directory.  This includes the HTML, CSS and JavaScript used by the front‑end.  A minimal mime‑type table is provided to send appropriate `Content-Type` headers.  A simple `404.html` is displayed when a file is not found.

### Front‑end

The front‑end is a single‑page application built with **vanilla JavaScript**, **HTML** and **CSS**.  Using vanilla JS avoids the need for bundlers or frameworks, which would have required external packages.  The UI workflow is managed by toggling between three `<section>` elements:

1. **Start screen** – Presents a welcome message and a button to begin the test.
2. **Test screen** – Displays the current section name, a countdown timer and one question at a time with multiple‑choice options.  Answers are stored as the user progresses.  A **Next** button advances to the next question; on the last question of a section the button reads **Finish Section**.
3. **Results screen** – After submitting answers to the server, the results screen displays a per‑section summary including a bar that visualises the fraction of correct answers.  The user can also retake the assessment.

Questions are fetched from the server on page load and grouped by section in the client script.  Each section’s timer runs independently, and if the timer reaches zero the user is automatically moved to the next section with their current answers saved.  The default duration for each section is five minutes (`300` seconds); these values can be adjusted in `script.js` (the `sectionDurations` object) to better approximate real SAT timing.

### Questions

Sample questions are defined in `questions.json`.  Each item has:

- `id` – A unique string used to map answers on the client to questions.
- `section` – Either “Reading & Writing” or “Math”; this string determines how the question is grouped and timed.
- `question` – The text of the question.
- `options` – An array of four answer strings.
- `correct` – The index (0‑based) of the correct option.

This structure makes it straightforward to add more questions or additional sections if desired.

## Design considerations & trade‑offs

- **Simplicity vs. realism:**  This portal focuses on the overall experience rather than perfectly replicating all SAT mechanics.  To keep the implementation compact and dependency‑free, the questions are intentionally limited and the timer values are shortened for demonstration.  In a production system one would implement real section lengths (e.g. 65 minutes for Reading & Writing and 70 minutes for Math) and include more nuanced question types (grid‑ins, passages, etc.).

- **No external packages:**  The environment for this assessment does not allow network access to install npm packages.  As a result both the server and client are written using only native Node.js and browser APIs.  A full‑fledged framework (Express.js on the server, React or Vue on the client) would normally simplify routing, state management and UI composition, but here we trade those conveniences for portability and ease of setup.

- **Single process:**  For demonstration purposes, the server stores question data and computes scores in memory.  There is no database or user authentication.  In a real application you would persist results for multiple users, support login and allow users to review past tests.

- **Accessibility & styling:**  The UI uses basic styles and colours aimed at clarity.  Additional work could improve accessibility (e.g. ARIA attributes, keyboard navigation) and responsiveness on small screens.  As this is a mock‑up, those concerns were secondary to delivering a clear flow.

## Future improvements

Given more time, the following enhancements could be considered:

- **Realistic content:**  Import a larger bank of SAT‑style questions, including passage‑based reading items and grid‑in math problems.  Integrate explanations for each answer to aid learning.
- **User accounts:**  Add a back‑end database (e.g. SQLite or PostgreSQL) and simple authentication so that students can log in, save progress and track performance over multiple sessions.
- **Analytics:**  Provide charts and insights showing strengths and weaknesses across concepts and question types.  This could include time spent per question, average accuracy by topic and recommended practice problems.
- **Responsive design & accessibility:**  Improve the user interface for mobile devices and ensure that assistive technologies can navigate the test effectively.
- **Deployment scripts:**  Automate deployment on a hosting service (e.g. Vercel or Railway) with environment variables for configuration.  Add a `package.json` script to serve the project with Node or a static server.

## Conclusion

This project delivers a self‑contained mock SAT experience using only core web technologies.  While minimal, it demonstrates thoughtfulness in guiding the user through a test, enforcing time limits and presenting results in a concise, helpful manner.  The absence of external dependencies makes it easy to run anywhere, and the code is structured for straightforward extension if more features are desired.