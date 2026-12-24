import Image from "next/image";
import { cn } from "@/lib/cn";
import { BrandMark } from "./StitchLine";

/** The logo set in Admin → Settings, or the built-in mark while none is uploaded. */
export function StoreMark({ logo, className }: { logo: string; className?: string }) {
  if (logo.length === 0) return <BrandMark {...(className === undefined ? {} : { className })} />;
  return <Image src={logo} alt="" width={56} height={56} className={cn("shrink-0 rounded-full object-cover", className)} />;
}
