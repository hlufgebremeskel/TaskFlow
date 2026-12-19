import { useEffect, useState } from 'react';

/**
 * Debounces a rapidly changing value (such as a search query),
 * clearing immediately when reset to an empty string.
 */
export function useDebounce(value, delayMs = 280) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    if (!value) {
      setDebouncedValue('');
      return undefined;
    }

    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
