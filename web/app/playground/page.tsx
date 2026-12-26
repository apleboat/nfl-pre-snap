import { redirect } from "next/navigation";
import ApiPlayground from "../api-playground";

export default function PlaygroundPage() {
  if (process.env.NODE_ENV !== "development") redirect("/");

  return (
    <main className="page-width expanded">
      <h1>API playground</h1>
      <ApiPlayground expanded />
    </main>
  );
}
