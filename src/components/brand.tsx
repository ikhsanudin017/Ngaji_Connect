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
          className="brand-logo"
        />
      ) : (
        <Image src="/Logo.png" width={43} height={43} alt="Logo NgajiConnect" className="brand-logo" />
      )}
      {!compact && (
        <span>
          {name}
          <small>Ruang tumbuh Qurani</small>
        </span>
      )}
    </span>
  );
}
