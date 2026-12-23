import Link from "next/link";
import { EmptyState } from "@/components/ui";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="center-screen sys-fallback">
      <EmptyState
        title="Page not found"
        action={
          <Link href="/" className="btn btn-primary">
            Back to projects
          </Link>
        }
      >
        There is nothing at this address. Check the link, or go back to your projects.
      </EmptyState>
    </main>
  );
}
