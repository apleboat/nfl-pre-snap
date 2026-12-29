import Image from "next/image";

export default function PresnapLogo({ href = "#top" }: { href?: string }) {
  return (
    <a className="wordmark" href={href} aria-label="PRESNAP home">
      <Image
        src="/logo/PRESNAP%20wordmark%2Blogo.svg"
        width={172}
        height={33}
        alt="PRESNAP"
        fetchPriority="high"
        unoptimized
      />
    </a>
  );
}
