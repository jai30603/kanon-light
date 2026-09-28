import { Metadata } from "next";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot Password - Kanon Light",
  description: "Reset your Kanon Light password.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
