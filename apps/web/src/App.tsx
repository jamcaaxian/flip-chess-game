import { useEffect, useState } from 'react';
import Home from './components/Home';
import LocalGame from './components/LocalGame';
import AiGame from './components/AiGame';
import OnlineGame from './components/OnlineGame';
import Tutorial from './components/Tutorial';

export type Route = 'home' | 'local' | 'ai' | 'online' | 'tutorial';

function parseRoute(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h === 'local' || h === 'ai' || h === 'online' || h === 'tutorial') return h;
  return 'home';
}

export function go(route: Route): void {
  window.location.hash = `/${route}`;
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseRoute);

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {route === 'home' && <Home />}
      {route === 'local' && <LocalGame />}
      {route === 'ai' && <AiGame />}
      {route === 'online' && <OnlineGame />}
      {route === 'tutorial' && <Tutorial />}
    </div>
  );
}
