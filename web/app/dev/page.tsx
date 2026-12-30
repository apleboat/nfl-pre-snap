import { redirect } from "next/navigation";

/** The homepage was here before launch. Old links still work. */
export default function OldHome() {
  redirect("/");
}
