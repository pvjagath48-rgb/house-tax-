import { Filter } from 'lucide-react';
import { Select, type SelectOption } from './Select';

export interface FilterDropdownProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly SelectOption[];
  placeholder?: string;
  className?: string;
}

export function FilterDropdown({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = 'All statuses',
  className,
}: FilterDropdownProps) {
  return (
    <div className={className}>
      <Select
        id={id}
        label={label}
        aria-label={label ?? placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={options}
        placeholder={placeholder}
        className="pl-9"
      />
      <Filter className="sr-only" aria-hidden="true" />
    </div>
  );
}
