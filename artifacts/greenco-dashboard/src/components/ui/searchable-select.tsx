import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";

interface SearchableSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: string[];
  placeholder: string;
  searchPlaceholder: string;
  allLabel?: string;
  allValue?: string;
  className?: string;
  triggerClassName?: string;
}

export function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder,
  searchPlaceholder,
  allLabel,
  allValue = "__all__",
  triggerClassName = "h-7 text-xs bg-background w-48",
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);

  const displayLabel = value && value !== allValue ? value : (allLabel ?? placeholder);
  const isAll = !value || value === allValue;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          role="combobox"
          aria-expanded={open}
          className={`${triggerClassName} inline-flex items-center justify-between rounded-md border border-input px-2.5 font-normal text-foreground hover:bg-accent focus:outline-none focus:ring-1 focus:ring-ring transition-colors`}
        >
          <span className={`truncate ${isAll ? "text-muted-foreground" : ""}`}>{displayLabel}</span>
          <ChevronsUpDown className="w-3 h-3 opacity-50 shrink-0 ml-1" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} className="h-8 text-xs" />
          <CommandList>
            <CommandEmpty className="py-3 text-xs text-center text-muted-foreground">Sin resultados</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value={allValue}
                onSelect={() => { onValueChange(allValue); setOpen(false); }}
                className="text-xs"
              >
                <Check className={`w-3.5 h-3.5 mr-2 shrink-0 ${isAll ? "opacity-100" : "opacity-0"}`} />
                {allLabel ?? placeholder}
              </CommandItem>
              {options.filter(Boolean).map((opt) => (
                <CommandItem
                  key={opt}
                  value={opt}
                  onSelect={() => { onValueChange(opt); setOpen(false); }}
                  className="text-xs"
                >
                  <Check className={`w-3.5 h-3.5 mr-2 shrink-0 ${value === opt ? "opacity-100" : "opacity-0"}`} />
                  {opt}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
