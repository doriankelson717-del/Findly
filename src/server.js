// Server entry point: loads settings, then starts the Express app.
require('dotenv').config({ quiet: true });

const app = require('./app');

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`Findly server listening on http://localhost:${port}`);
});
