import dotenv from 'dotenv';
dotenv.config();

const email = `shazmeenayaz1+${Date.now()}@gmail.com`;
const form = new FormData();
form.append('name', 'Email Flow Test');
form.append('email', email);
form.append('phone', '03001234567');
form.append('password', 'Test1234');

try {
  const response = await fetch('http://127.0.0.1:9000/auth/register', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(100000),
  });
  const text = await response.text();
  console.log(JSON.stringify({ status: response.status, email, body: text }));
} catch (error) {
  console.log(JSON.stringify({ status: 'network-error', email, error: error.message }));
  process.exit(1);
}
