// On Vercel the whole Nest app is one function. It is built once per instance and then answers everything.
import app from '../dist/app.js';

let ready;
export default async function handler(req, res) {
  ready ??= app.createApp().then(async (nest) => (await nest.init(), nest.getHttpAdapter().getInstance()));
  return (await ready)(req, res);
}
