import { BookOpen } from "lucide-react";
import Image from "next/image";
export function Brand({
  name = "NgajiConnect",
  compact = false,
  logo,
}: {
  name?: string;
  compact?: boolean;
  logo?: string | null;
}) {
  return (
    <span className="brand">
      {logo ? (
        <Image
          src={logo}
          unoptimized
          width={43}
          height={43}
          alt={`Logo ${name}`}
          className="rounded-xl object-contain"
        />
      ) : (
        <span className="brand-mark">
          <BookOpen size={24} strokeWidth={1.8} />
          <span />
        </span>
      )}
      {!compact && (
        <span>
          {name}
          <small>RUANG TUMBUH QURANI</small>
        </span>
      )}
    </span>
  );
}
