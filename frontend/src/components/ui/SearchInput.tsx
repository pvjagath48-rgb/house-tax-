import { Search, X } from 'lucide-react';
import { Input, type InputProps } from './Input';

export interface SearchInputProps extends Omit<InputProps, 'leftAdornment' | 'rightAdornment'> {
  value: string;
  onValueChange: (value: string) => void;
}

export function SearchInput({
  value,
  onValueChange,
  placeholder = 'Search records...',
  'aria-label': ariaLabel = 'Search',
  ...rest
}: SearchInputProps) {
  return (
    <Input
      type="search"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      leftAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
      rightAdornment={
        value ? (
          <button
            type="button"
            onClick={() => onValueChange('')}
            aria-label="Clear search"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-white/10 hover:text-[var(--color-text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : undefined
      }
      {...rest}
    />
  );
}
