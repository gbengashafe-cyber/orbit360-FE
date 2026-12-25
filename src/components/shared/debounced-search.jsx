import { useDebounce } from '@/api/apiClient';
import { Input } from '@/components/ui/input';
import { Search, X } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';

/** Search box with a clear button. Its accessible name is `label`, or the placeholder without its trailing dots. */
export function DebouncedSearch({ value, onSearch, delay = 500, loading = false, onChange, placeholder = 'Search...', label }) {
  const inputRef = useRef(null);
  const debouncedValue = useDebounce(value, delay);

  const onSearchRef = useRef(onSearch);
  const lastSearchRef = useRef(debouncedValue.trim());

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  // Report a search only when its text changes. Pages return to page 1 here, so a re-render must not repeat it.
  const reportSearch = useCallback((text) => {
    if (text === lastSearchRef.current) return;
    lastSearchRef.current = text;
    onSearchRef.current?.(text);
  }, []);

  useEffect(() => {
    if (value === debouncedValue) reportSearch(debouncedValue.trim());
  }, [value, debouncedValue, reportSearch]);

  const handleClear = () => {
    if (onChange) onChange('');
    reportSearch('');
  };

  // The clear button disappears once the box is empty, so keep keyboard focus in the search box.
  const handleClearClick = () => {
    handleClear();
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      handleClear();
    }
  };

  return (
    <div className="relative">
      <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />

      <Input
        ref={inputRef}
        aria-label={label || placeholder.replace(/(\.{3}|…)$/, '')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="px-9 bg-white"
      />

      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
        {loading ? (
          <div aria-hidden="true" className="animate-spin h-4 w-4 border-2 border-muted-foreground border-t-transparent rounded-full" />
        ) : (
          value && (
            <button
              type="button"
              onClick={handleClearClick}
              aria-label="Clear search"
              title="Clear search"
              className="rounded-sm text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" className="w-4 h-4" />
            </button>
          )
        )}
      </div>
    </div>
  );
}
