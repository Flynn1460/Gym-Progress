'use strict';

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
let nextScript = 0;

function loadNextAppScript() {
  if (nextScript === appScripts.length) return;
  const script = document.createElement('script');
  script.src = appScripts[nextScript++];
  script.async = false;
  script.onload = loadNextAppScript;
  script.onerror = () => {
    console.error(`Could not load app module: ${script.src}`);
    const error = document.createElement('p');
    error.className = 'note bad';
    error.setAttribute('role', 'alert');
    error.textContent = 'The app could not load one of its files. Check the server and reload.';
    document.body.append(error);
  };
  document.head.append(script);
}

loadNextAppScript();
