import { redirect } from "next/navigation";

export default function ChallengesRedirectPage() {
  redirect("/dashboard#badges");
}
