import { useEffect, useRef, useState } from 'react';
import { message } from './contract';
export function useRead(load, deps) {
  const [version, setVersion] = useState(0);
    const [result, setResult] = useState({});
  const loader = useRef(load);
  loader.current = load;
  const key = JSON.stringify([...deps, version]);
  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => loader.current())
      .then(
        (data) => {
          if (alive) {setResult({ key, data });}
        },
        (err) => {
          if (alive) {setResult({ key, error: message(err) });}
        },
      );
    return () => {
      alive = false;
    };
  }, [key]);
  return { ...(result.key === key ? result : { loading: true }), reload: () => setVersion((n) => n + 1) };
}
