import { Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const PORTAL_NAME = "Portal da Clínica";

interface Props {
  size?: number;
  className?: string;
}

export function PortalBrandMark({ size = 32, className }: Props) {
  return (
    <div
      className={cn("flex items-center justify-center rounded-lg bg-primary flex-shrink-0", className)}
      style={{ height: size, width: size }}
    >
      <Building2 className="text-white" style={{ height: size * 0.55, width: size * 0.55 }} />
    </div>
  );
}
