// Wurzelseite – leitet sofort zum Dashboard weiter.
// Die Middleware stellt sicher, dass nicht eingeloggte Nutzer vorher zu /login umgeleitet werden.
import { redirect } from "next/navigation";

export default function Startseite() {
  redirect("/dashboard");
}
