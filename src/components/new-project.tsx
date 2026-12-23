import Link from "next/link";

export function NewProjectButton({ className = "btn btn-primary" }: { className?: string }) {
  return (
    <Link href="/new" className={className}>
      <span aria-hidden>+</span> New project
    </Link>
  );
}
