import './diagnostics.ts';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './site/site-tokens.css';
import './global.css';
import { render } from '@solidjs/web';
import { App } from './App.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
render(() => <App />, root);
