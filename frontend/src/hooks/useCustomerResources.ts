'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

// Fetch each section independently. A failed request must never become an empty
// wallet/account list, and a response for a previous customer must never win.
export function useCustomerResources(customerId: string | null | undefined, resources: Record<string, { path: string; apply: (value: any) => void }>, enabled = true) {
  const resourcesRef = useRef(resources);
  resourcesRef.current = resources;
  const generation = useRef(0);
  const requests = useRef<Record<string, number>>({});
  const [states, setStates] = useState<Record<string, 'loading' | 'ready' | 'error'>>({});
  const retry = useCallback(async (key: string) => {
    const resource = resourcesRef.current[key];
    const gen = generation.current;
    const request = requests.current[key] = (requests.current[key] || 0) + 1;
    const current = () => gen === generation.current && request === requests.current[key];
    setStates(s => ({ ...s, [key]: 'loading' }));
    try {
      let result = await api(resource.path);
      if (key === 'tickets') {
        const tickets = [...result.tickets];
        let page = 1;
        while (tickets.length < result.total) {
          const next = await api(`${resource.path}&page=${++page}`);
          if (!next.tickets.length) throw new Error('Incomplete ticket history');
          tickets.push(...next.tickets);
        }
        result = { ...result, tickets };
      }
      if (!current()) return;
      resource.apply(result);
      setStates(s => ({ ...s, [key]: 'ready' }));
    } catch (error: any) {
      if (!current()) return;
      console.warn('customer.section.load', { section: key, status: error?.status });
      setStates(s => ({ ...s, [key]: 'error' }));
    }
  }, []);
  useEffect(() => {
    generation.current += 1;
    if (!customerId || !enabled) { setStates({}); return; }
    setStates(Object.fromEntries(Object.keys(resourcesRef.current).map(key => [key, 'loading'])));
    Object.keys(resourcesRef.current).forEach(key => void retry(key));
    return () => { generation.current += 1; };
  }, [customerId, enabled, retry]);
  return { states, retry };
}
