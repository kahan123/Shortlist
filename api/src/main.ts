import { createApp } from './app';

void createApp().then((app) => app.listen(Number(process.env.PORT || 4000)).then(() => console.log('Shortlist API on', process.env.PORT || 4000)));
