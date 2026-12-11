import { Suspense } from "react";
import { LoginCard } from "./login-card";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="login">
      <Suspense>
        <LoginCard />
      </Suspense>
    </div>
  );
}
