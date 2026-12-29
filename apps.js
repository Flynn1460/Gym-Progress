'use strict';

try {
  const scheme = localStorage.getItem('liftlog.scheme.v1');
  if (scheme) document.documentElement.dataset.scheme = scheme;
} catch (error) {
  console.warn(error.message);
}

const appScripts = [
  '/app-shell.js',
  '/windows/todo/client.js',
  '/windows/workout/client.js',
  '/windows/workout/percentile-model.js',
  '/windows/workout/percentile-age.js',
  '/windows/workout/percentile.js',
  '/windows/notes/client.js',
  '/windows/work/client.js',
  '/main.js',
];
for (const src of appScripts) {
  const script = document.createElement('script');
  script.src = src;
  script.async = false;
  script.onerror = () => {
    console.error(`Could not load app module: ${script.src}`);
    if (document.querySelector('[data-load-error]')) return;
    const error = document.createElement('p');
    error.className = 'note bad';
    error.setAttribute('role', 'alert');
    error.dataset.loadError = '';
    error.textContent = 'The app could not load one of its files. Check the server and reload.';
    document.body.append(error);
  };
  document.head.append(script);
}
