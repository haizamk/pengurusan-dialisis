"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { cn } from "@/lib/utils"

export function ChoiceSelect({
  value,
  onChange,
  placeholder,
  options,
  id,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  options: { value: string; label: string }[]
  id?: string
  className?: string
}) {
  return (
    <Select
      value={value || null}
      onValueChange={(next) => {
        if (next) onChange(next)
      }}
      items={options}
    >
      <SelectTrigger id={id} className={cn("w-full max-w-full !h-11 overflow-hidden", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
