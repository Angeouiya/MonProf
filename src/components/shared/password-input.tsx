"use client";

import { useId, useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<ComponentProps<typeof Input>, "type"> & {
  wrapperClassName?: string;
  defaultVisible?: boolean;
};

export function PasswordInput({ className, wrapperClassName, defaultVisible = false, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(defaultVisible);
  const generatedId = useId();
  const inputId = typeof props.id === "string" && props.id.trim() ? props.id : `password-${generatedId}`;
  const controlLabel = visible ? "Masquer le mot de passe" : "Afficher le mot de passe";
  const controlText = visible ? "Masquer" : "Voir";

  return (
    <div
      className={cn("relative", wrapperClassName)}
      data-password-field
      data-password-can-verify="true"
      data-password-visible={visible ? "true" : "false"}
    >
      <Input
        {...props}
        id={inputId}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        className={cn(className, "pr-28")}
        data-password-input
        spellCheck={false}
      />
      <button
        type="button"
        disabled={props.disabled}
        onClick={() => setVisible((current) => !current)}
        className="absolute right-1.5 top-1/2 inline-flex h-9 min-w-20 -translate-y-1/2 items-center justify-center gap-1 rounded-md bg-[#EDF3FA] px-2 text-xs font-semibold text-[#17395E] transition hover:bg-[#DDEAF9] disabled:opacity-50 aria-pressed:bg-[#DBE8F7]"
        aria-controls={inputId}
        aria-label={controlLabel}
        aria-pressed={visible}
        data-password-visibility-toggle
        data-password-visibility-label={controlText.toLowerCase()}
      >
        {visible ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
        <span>{controlText}</span>
      </button>
    </div>
  );
}
