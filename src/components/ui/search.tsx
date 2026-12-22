"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icon";

export function Search({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [input, setInput] = useState(value);
  useEffect(() => {
    if (input.trim() === value) return;
    const id = setTimeout(() => onChange(input), 240);
    return () => clearTimeout(id);
  }, [input, value, onChange]);
  return (
    <label className="search">
      <Icon name="search" />
      <input
        type="search"
        maxLength={120}
        aria-label={label}
        placeholder={placeholder}
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
    </label>
  );
}
