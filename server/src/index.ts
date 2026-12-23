import { createApp } from './app.js';
import { config } from './config.js';
import { VerificationService } from './services/verificationService.js';

await VerificationService.recoverInterrupted();

createApp().listen(config.port, () => {
  console.log(`Plax API running on http://localhost:${config.port}`);
});
