import { generateVAPIDKeys } from 'web-push';

const keys = generateVAPIDKeys();
console.log('Add these 3 lines to your Server/.env (local and EC2):');
console.log('------------------------------------------------------------');
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log('VAPID_SUBJECT=mailto:no-reply@hostelzzz.in');
console.log('------------------------------------------------------------');
