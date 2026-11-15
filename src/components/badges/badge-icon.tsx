import * as React from "react";
import {
  Award,
  Medal,
  Trophy,
  Sparkles,
  Star,
  Crown,
  Flame,
  ShieldCheck,
  type LucideProps,
} from "lucide-react";
import type { BadgeIconName } from "@/features/badges/definitions";

interface BadgeIconProps extends LucideProps {
  name: BadgeIconName;
}

export function BadgeIcon({ name, ...props }: BadgeIconProps) {
  switch (name) {
    case "Award":
      return <Award {...props} />;
    case "Medal":
      return <Medal {...props} />;
    case "Trophy":
      return <Trophy {...props} />;
    case "Sparkles":
      return <Sparkles {...props} />;
    case "Star":
      return <Star {...props} />;
    case "Crown":
      return <Crown {...props} />;
    case "Flame":
      return <Flame {...props} />;
    case "ShieldCheck":
      return <ShieldCheck {...props} />;
    default:
      return <Award {...props} />;
  }
}
