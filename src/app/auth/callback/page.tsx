import { Suspense } from "react";
import { Callback } from "./callback";

export default function CallbackPage() {
  return (
    <Suspense>
      <Callback />
    </Suspense>
  );
}
