import { Metadata } from "next";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Sign Up - Kanon Light",
  description:
    "Create an account on Kanon Light to rate, review, and track anime, manga, and manhwa.",
};

export default function SignupPage() {
  return <SignupForm />;
}
